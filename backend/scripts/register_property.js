const { db } = require('../db');
const { ethers } = require('ethers');
const LandChainABI = require('../../contracts/artifacts/contracts/LandChain.sol/LandChain.json').abi;
require('dotenv').config();

// Direct blockchain interaction function
async function registerPropertyDirectly(propertyData) {
  try {
    console.log('Initializing blockchain connection...');
    
    // Initialize provider and wallet
    const provider = new ethers.providers.JsonRpcProvider(process.env.BLOCKCHAIN_RPC_URL || 'http://localhost:8545');
    const wallet = new ethers.Wallet(process.env.COMMISSIONER_PRIVATE_KEY, provider);
    const contractAddress = process.env.CONTRACT_ADDRESS;
    
    console.log('Blockchain connection details:', {
      rpcUrl: process.env.BLOCKCHAIN_RPC_URL,
      contractAddress,
      walletAddress: wallet.address
    });
    
    // Create contract instance
    const contract = new ethers.Contract(contractAddress, LandChainABI, wallet);
    
    console.log('Calling registerProperty on contract with:', propertyData);
    
    // Call the registerProperty function
    const tx = await contract.registerProperty(
      propertyData.location,
      propertyData.area,
      propertyData.propertyType,
      { gasLimit: 2000000 } // Add explicit gas limit
    );
    
    console.log('Transaction sent, waiting for confirmation...');
    const receipt = await tx.wait();
    
    console.log('Transaction mined:', {
      transactionHash: receipt.transactionHash,
      blockNumber: receipt.blockNumber,
      gasUsed: receipt.gasUsed.toString(),
      events: receipt.events?.map(e => e.event)
    });
    
    // Find the PropertyRegistered event
    const event = receipt.events?.find(e => e.event === 'PropertyRegistered');
    const propertyId = event?.args?.id?.toString();
    
    console.log('Property registered with ID:', propertyId);
    
    return {
      success: true,
      transactionHash: receipt.transactionHash,
      propertyId: propertyId
    };
  } catch (error) {
    console.error('Error in direct blockchain interaction:', {
      message: error.message,
      code: error.code,
      data: error.data,
      stack: error.stack
    });
    throw error;
  }
}

async function registerPropertyOnBlockchain(propertyId) {
  return new Promise((resolve, reject) => {
    console.log(`Starting registration for property: ${propertyId}`);
    
    // Get the property details
    db.get('SELECT * FROM properties WHERE property_id = ?', [propertyId], async (err, property) => {
      if (err) {
        console.error('Error fetching property from database:', err);
        return reject(err);
      }

      if (!property) {
        const error = new Error(`Property with ID ${propertyId} not found`);
        console.error(error.message);
        return reject(error);
      }

      console.log('Property found in database:', {
        propertyId: property.property_id,
        address: property.address,
        size: property.size,
        type: property.type
      });

      try {
        // Convert size to a number
        const area = parseInt(property.size, 10) || 0;
        
        // Register property directly on the blockchain
        console.log('Registering property on blockchain...');
        const result = await registerPropertyDirectly({
          location: property.address,
          area: area,
          propertyType: property.type
        });

        if (!result.success) {
          throw new Error(result.error || 'Failed to register property on blockchain');
        }

        console.log('Property registered on blockchain:', result);

        // Update the property in the database
        console.log('Updating database with blockchain details...');
        db.run(
          `UPDATE properties 
           SET blockchain_status = 'registered', 
               blockchain_tx_hash = ?,
               blockchain_property_id = ?
           WHERE property_id = ?`,
          [result.transactionHash, result.propertyId || propertyId, propertyId],
          function(err) {
            if (err) {
              console.error('Error updating property in database:', err);
              return reject(err);
            }
            console.log(`Successfully updated property ${propertyId} in database`);
            resolve({
              success: true,
              transactionHash: result.transactionHash,
              propertyId: result.propertyId || propertyId
            });
          }
        );
      } catch (error) {
        console.error('Error in blockchain registration process:', {
          message: error.message,
          stack: error.stack
        });
        reject(error);
      }
    });
  });
}

// Get property ID from command line arguments
const propertyId = process.argv[2];
if (!propertyId) {
  console.error('Please provide a property ID');
  process.exit(1);
}

// Run the registration
registerPropertyOnBlockchain(propertyId)
  .then(result => {
    console.log('Success:', result);
    process.exit(0);
  })
  .catch(error => {
    console.error('Error:', error.message);
    process.exit(1);
  });
