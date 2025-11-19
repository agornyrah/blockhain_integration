const { ethers } = require('hardhat');
const fs = require('fs');
const path = require('path');

async function main() {
  // Get the contract factory
  const LandRegistry = await ethers.getContractFactory('LandRegistry');
  
  console.log('Deploying LandRegistry...');
  
  // Deploy the contract
  const landRegistry = await LandRegistry.deploy();
  await landRegistry.deployed();
  
  console.log('LandRegistry deployed to:', landRegistry.address);
  
  // Create deployment info object
  const deploymentInfo = {
    network: 'localhost',
    contract: 'LandRegistry',
    address: landRegistry.address,
    deployer: (await ethers.getSigners())[0].address,
    timestamp: new Date().toISOString(),
  };
  
  // Create deployments directory if it doesn't exist
  const deploymentsDir = path.join(__dirname, '../deployments');
  if (!fs.existsSync(deploymentsDir)) {
    fs.mkdirSync(deploymentsDir, { recursive: true });
  }
  
  // Create network directory if it doesn't exist
  const networkDir = path.join(deploymentsDir, 'localhost');
  if (!fs.existsSync(networkDir)) {
    fs.mkdirSync(networkDir, { recursive: true });
  }
  
  // Write deployment info to a JSON file
  fs.writeFileSync(
    path.join(networkDir, 'LandRegistry.json'),
    JSON.stringify(deploymentInfo, null, 2)
  );
  
  console.log('Deployment info saved to deployments/localhost/LandRegistry.json');
}

// We recommend this pattern to be able to use async/await everywhere
// and properly handle errors.
main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
