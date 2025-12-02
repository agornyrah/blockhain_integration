const Blockchain = {
  contract: null,
  signer: null,
  address: null,
  abi: [
    {
      "anonymous": false,
      "inputs": [
        {
          "indexed": true,
          "internalType": "uint256",
          "name": "landId",
          "type": "uint256"
        },
        {
          "indexed": true,
          "internalType": "address",
          "name": "owner",
          "type": "address"
        },
        {
          "indexed": false,
          "internalType": "string",
          "name": "location",
          "type": "string"
        },
        {
          "indexed": false,
          "internalType": "uint256",
          "name": "size",
          "type": "uint256"
        }
      ],
      "name": "LandRegistered",
      "type": "event"
    },
    {
      "anonymous": false,
      "inputs": [
        {
          "indexed": true,
          "internalType": "uint256",
          "name": "landId",
          "type": "uint256"
        },
        {
          "indexed": false,
          "internalType": "string",
          "name": "newLocation",
          "type": "string"
        },
        {
          "indexed": false,
          "internalType": "uint256",
          "name": "newSize",
          "type": "uint256"
        }
      ],
      "name": "LandUpdated",
      "type": "event"
    },
    {
      "anonymous": false,
      "inputs": [
        {
          "indexed": true,
          "internalType": "uint256",
          "name": "landId",
          "type": "uint256"
        }
      ],
      "name": "LandUnregistered",
      "type": "event"
    },
    {
      "anonymous": false,
      "inputs": [
        {
          "indexed": true,
          "internalType": "uint256",
          "name": "landId",
          "type": "uint256"
        },
        {
          "indexed": true,
          "internalType": "address",
          "name": "previousOwner",
          "type": "address"
        },
        {
          "indexed": true,
          "internalType": "address",
          "name": "newOwner",
          "type": "address"
        }
      ],
      "name": "OwnershipTransferred",
      "type": "event"
    },
    {
      "inputs": [
        {
          "internalType": "uint256",
          "name": "_landId",
          "type": "uint256"
        }
      ],
      "name": "getLand",
      "outputs": [
        {
          "internalType": "address",
          "name": "",
          "type": "address"
        },
        {
          "internalType": "string",
          "name": "",
          "type": "string"
        },
        {
          "internalType": "uint256",
          "name": "",
          "type": "uint256"
        },
        {
          "internalType": "bool",
          "name": "",
          "type": "bool"
        }
      ],
      "stateMutability": "view",
      "type": "function"
    },
    {
      "inputs": [],
      "name": "landCount",
      "outputs": [
        {
          "internalType": "uint256",
          "name": "",
          "type": "uint256"
        }
      ],
      "stateMutability": "view",
      "type": "function"
    },
    {
      "inputs": [
        {
          "internalType": "uint256",
          "name": "",
          "type": "uint256"
        }
      ],
      "name": "lands",
      "outputs": [
        {
          "internalType": "address",
          "name": "owner",
          "type": "address"
        },
        {
          "internalType": "string",
          "name": "location",
          "type": "string"
        },
        {
          "internalType": "uint256",
          "name": "size",
          "type": "uint256"
        },
        {
          "internalType": "bool",
          "name": "isRegistered",
          "type": "bool"
        }
      ],
      "stateMutability": "view",
      "type": "function"
    },
    {
      "inputs": [
        {
          "internalType": "string",
          "name": "_location",
          "type": "string"
        },
        {
          "internalType": "uint256",
          "name": "_size",
          "type": "uint256"
        }
      ],
      "name": "registerLand",
      "outputs": [],
      "stateMutability": "nonpayable",
      "type": "function"
    },
    {
      "inputs": [
        {
          "internalType": "uint256",
          "name": "_landId",
          "type": "uint256"
        },
        {
          "internalType": "address",
          "name": "_newOwner",
          "type": "address"
        }
      ],
      "name": "transferOwnership",
      "outputs": [],
      "stateMutability": "nonpayable",
      "type": "function"
    },
    {
      "inputs": [
        {
          "internalType": "uint256",
          "name": "_landId",
          "type": "uint256"
        }
      ],
      "name": "unregisterLand",
      "outputs": [],
      "stateMutability": "nonpayable",
      "type": "function"
    },
    {
      "inputs": [
        {
          "internalType": "uint256",
          "name": "_landId",
          "type": "uint256"
        },
        {
          "internalType": "string",
          "name": "_newLocation",
          "type": "string"
        },
        {
          "internalType": "uint256",
          "name": "_newSize",
          "type": "uint256"
        }
      ],
      "name": "updateLandDetails",
      "outputs": [],
      "stateMutability": "nonpayable",
      "type": "function"
    }
  ],

  async init() {
    if (typeof window.ethereum !== 'undefined') {
      try {
        // Request account access
        await window.ethereum.request({ method: 'eth_requestAccounts' });
        const provider = new ethers.providers.Web3Provider(window.ethereum);
        this.signer = provider.getSigner();

        // Load contract address
        const response = await fetch('../js/contract-address.json');
        const data = await response.json();
        this.address = data.LandChain;

        // Initialize contract
        this.contract = new ethers.Contract(this.address, this.abi, this.signer);
        console.log("Blockchain initialized. Contract address:", this.address);
        return true;
      } catch (error) {
        console.error("User denied account access or error initializing:", error);
        return false;
      }
    } else {
      console.error("Metamask not found!");
      return false;
    }
  },

  async registerLand(location, size) {
    if (!this.contract) {
      const initialized = await this.init();
      if (!initialized) {
        return { success: false, error: "Failed to initialize blockchain connection. Please check Metamask." };
      }
    }
    try {
      console.log(`Registering land: ${location}, ${size} sqm`);
      const tx = await this.contract.registerLand(location, size);
      console.log("Transaction sent:", tx.hash);
      await tx.wait();
      console.log("Transaction confirmed!");
      return { success: true, hash: tx.hash };
    } catch (error) {
      console.error("Error registering land:", error);
      return { success: false, error: error.message };
    }
  },

  async transferOwnership(landId, newOwner) {
    if (!this.contract) {
      const initialized = await this.init();
      if (!initialized) {
        return { success: false, error: "Failed to initialize blockchain connection. Please check Metamask." };
      }
    }
    try {
      const tx = await this.contract.transferOwnership(landId, newOwner);
      await tx.wait();
      return { success: true, hash: tx.hash };
    } catch (error) {
      console.error("Error transferring ownership:", error);
      return { success: false, error: error.message };
    }
  },

  async unregisterLand(landId) {
    if (!this.contract) {
      const initialized = await this.init();
      if (!initialized) {
        return { success: false, error: "Failed to initialize blockchain connection. Please check Metamask." };
      }
    }
    try {
      console.log(`Unregistering land ID: ${landId}`);
      const tx = await this.contract.unregisterLand(landId);
      console.log("Unregister transaction sent:", tx.hash);
      await tx.wait();
      console.log("Unregister confirmed!");
      return { success: true, hash: tx.hash };
    } catch (error) {
      console.error("Error unregistering land:", error);
      return { success: false, error: error.message };
    }
  },

  async getLandIdByLocation(location) {
    if (!this.contract) {
      const success = await this.init();
      if (!success) return null;
    }
    try {
      const count = await this.contract.landCount();
      const total = count.toNumber();
      const searchLocation = location.trim().toLowerCase();

      for (let i = 1; i <= total; i++) {
        const land = await this.contract.getLand(i);
        // land is [owner, location, size, isRegistered]
        // Compare locations case-insensitively and trimmed
        if (land[1].trim().toLowerCase() === searchLocation) {
          return i;
        }
      }
      return null;
    } catch (error) {
      console.error("Error finding land by location:", error);
      return null;
    }
  },

  // Get current network information
  async getNetwork() {
    if (!window.ethereum) return null;
    try {
      const provider = new ethers.providers.Web3Provider(window.ethereum);
      const network = await provider.getNetwork();
      return network;
    } catch (error) {
      console.error("Error getting network:", error);
      return null;
    }
  },

  // Get blockchain explorer URL for transaction hash
  getExplorerUrl(txHash) {
    if (!txHash) return null;

    // Get network from Metamask
    if (window.ethereum && window.ethereum.chainId) {
      const chainId = parseInt(window.ethereum.chainId, 16);

      switch (chainId) {
        case 1: // Ethereum Mainnet
          return `https://etherscan.io/tx/${txHash}`;
        case 11155111: // Sepolia Testnet
          return `https://sepolia.etherscan.io/tx/${txHash}`;
        case 5: // Goerli Testnet (deprecated but still used)
          return `https://goerli.etherscan.io/tx/${txHash}`;
        case 31337: // Hardhat Local
        default:
          // For local network, return null (will just show hash)
          return null;
      }
    }
    return null;
  },

  // Get network name for display
  getNetworkName() {
    if (window.ethereum && window.ethereum.chainId) {
      const chainId = parseInt(window.ethereum.chainId, 16);

      switch (chainId) {
        case 1:
          return 'Ethereum Mainnet';
        case 11155111:
          return 'Sepolia Testnet';
        case 5:
          return 'Goerli Testnet';
        case 31337:
          return 'Hardhat Local';
        default:
          return `Unknown Network (${chainId})`;
      }
    }
    return 'Unknown';
  },

  // Format transaction hash for display (shortened)
  formatTxHash(txHash) {
    if (!txHash) return 'N/A';
    if (txHash.length < 20) return txHash;
    return `${txHash.substring(0, 6)}...${txHash.substring(txHash.length - 4)}`;
  }
};

// Expose to window
window.Blockchain = Blockchain;
