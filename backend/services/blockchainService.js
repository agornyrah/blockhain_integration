const { ethers } = require('ethers');
const path = require('path');
const fs = require('fs');

// Initialize provider (using Hardhat local node for development)
const provider = new ethers.providers.JsonRpcProvider(process.env.BLOCKCHAIN_RPC_URL || 'http://127.0.0.1:8545');

// Load contract ABI and address
const contractArtifactPath = path.join(__dirname, '../../artifacts/contracts/LandRegistry.sol/LandRegistry.json');
let contractABI = [];
let contractAddress = process.env.CONTRACT_ADDRESS;

// Load contract ABI from file if it exists
// Load contract ABI from file if it exists
if (fs.existsSync(contractArtifactPath)) {
  const artifact = JSON.parse(fs.readFileSync(contractArtifactPath, 'utf8'));
  contractABI = artifact.abi;
  if (!contractAddress) {
    // Try to get address from deployments if not set in env
    const deploymentPath = path.join(__dirname, '../../deployments/localhost/LandRegistry.json');
    if (fs.existsSync(deploymentPath)) {
      const deployment = JSON.parse(fs.readFileSync(deploymentPath, 'utf8'));
      contractAddress = deployment.address;
    } else {
      // Try frontend contract-address.json
      const frontendPath = path.join(__dirname, '../../frontend/js/contract-address.json');
      if (fs.existsSync(frontendPath)) {
        try {
          const data = JSON.parse(fs.readFileSync(frontendPath, 'utf8'));
          contractAddress = data.LandChain;
        } catch (e) {
          console.error("Error reading frontend contract address:", e);
        }
      }
    }
  }
}

// Initialize contract
let landRegistryContract;
if (contractABI.length > 0 && contractAddress) {
  landRegistryContract = new ethers.Contract(contractAddress, contractABI, provider);
} else {
  console.warn("Warning: Could not initialize LandRegistry contract. ABI or Address missing.");
  console.warn("ABI Loaded:", contractABI.length > 0);
  console.warn("Address:", contractAddress);
}

class BlockchainService {
  constructor() {
    this.signer = null;
    this.contract = landRegistryContract;
    this.initialized = false;
  }

  async initialize(privateKey) {
    if (this.initialized) return true;

    if (!this.contract) {
      console.error("BlockchainService: Contract not initialized. Cannot connect signer.");
      return false;
    }

    try {
      if (!privateKey) {
        throw new Error('Private key is required for blockchain operations');
      }

      this.signer = new ethers.Wallet(privateKey, provider);
      this.contract = this.contract.connect(this.signer);
      this.initialized = true;
      return true;
    } catch (error) {
      console.error('Error initializing blockchain service:', error);
      return false;
    }
  }

  // Register a new land property on the blockchain
  async registerLand(location, size) {
    try {
      if (!this.initialized) {
        await this.initialize(process.env.ADMIN_PRIVATE_KEY);
      }

      const tx = await this.contract.registerLand(location, size);
      const receipt = await tx.wait();

      // Get the land ID from the event
      const event = receipt.events?.find(e => e.event === 'LandRegistered');
      const landId = event?.args?.landId.toNumber();

      return {
        success: true,
        landId,
        transactionHash: receipt.transactionHash,
        blockNumber: receipt.blockNumber
      };
    } catch (error) {
      console.error('Error registering land on blockchain:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Transfer land ownership on the blockchain
  async transferOwnership(landId, newOwner) {
    try {
      if (!this.initialized) {
        await this.initialize(process.env.ADMIN_PRIVATE_KEY);
      }

      const tx = await this.contract.transferOwnership(landId, newOwner);
      const receipt = await tx.wait();

      return {
        success: true,
        transactionHash: receipt.transactionHash,
        blockNumber: receipt.blockNumber
      };
    } catch (error) {
      console.error('Error transferring land ownership on blockchain:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Update land details
  async updateLandDetails(landId, newLocation, newSize) {
    try {
      if (!this.initialized) {
        await this.initialize(process.env.ADMIN_PRIVATE_KEY);
      }

      const tx = await this.contract.updateLandDetails(landId, newLocation, newSize);
      const receipt = await tx.wait();

      return {
        success: true,
        transactionHash: receipt.transactionHash,
        blockNumber: receipt.blockNumber
      };
    } catch (error) {
      console.error('Error updating land details on blockchain:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Get land details from blockchain
  async getLand(landId) {
    try {
      const [owner, location, size, isRegistered] = await this.contract.getLand(landId);
      return {
        id: parseInt(landId),
        owner,
        location,
        size: size.toNumber(),
        isRegistered
      };
    } catch (error) {
      console.error('Error fetching land details from blockchain:', error);
      return null;
    }
  }

  // Get total land count
  async getLandCount() {
    try {
      const count = await this.contract.landCount();
      return count.toNumber();
    } catch (error) {
      console.error('Error getting land count:', error);
      return 0;
    }
  }

  // Listen to land transfer events
  listenToTransfers(callback) {
    if (!this.contract) {
      console.error('Contract not initialized');
      return null;
    }

    const filter = this.contract.filters.OwnershipTransferred();
    this.contract.on(filter, (landId, from, to, event) => {
      callback({
        landId: landId.toNumber(),
        from,
        to,
        transactionHash: event.transactionHash,
        blockNumber: event.blockNumber
      });
    });
  }

  // Listen to land registration events
  listenToRegistrations(callback) {
    if (!this.contract) {
      console.error('Contract not initialized');
      return null;
    }

    const filter = this.contract.filters.LandRegistered();
    this.contract.on(filter, (landId, owner, location, size, event) => {
      callback({
        landId: landId.toNumber(),
        owner,
        location,
        size: size.toNumber(),
        transactionHash: event.transactionHash,
        blockNumber: event.blockNumber
      });
    });
  }

  // Listen to land update events
  listenToUpdates(callback) {
    if (!this.contract) {
      console.error('Contract not initialized');
      return null;
    }

    const filter = this.contract.filters.LandUpdated();
    this.contract.on(filter, (landId, newLocation, newSize, event) => {
      callback({
        landId: landId.toNumber(),
        newLocation,
        newSize: newSize.toNumber(),
        transactionHash: event.transactionHash,
        blockNumber: event.blockNumber
      });
    });
  }
}

// Create a singleton instance
const blockchainService = new BlockchainService();

// Initialize with admin key if available
if (process.env.ADMIN_PRIVATE_KEY) {
  blockchainService.initialize(process.env.ADMIN_PRIVATE_KEY)
    .then(initialized => {
      if (initialized) {
        console.log('Blockchain service initialized successfully');
      } else {
        console.warn('Failed to initialize blockchain service');
      }
    });
}

module.exports = blockchainService;
