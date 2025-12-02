// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract LandRegistry {
    struct Land {
        address owner;
        string location;
        uint256 size;
        bool isRegistered;
    }

    mapping(uint256 => Land) public lands;
    uint256 public landCount;

    // Events
    event LandRegistered(uint256 indexed landId, address indexed owner, string location, uint256 size);
    event OwnershipTransferred(uint256 indexed landId, address indexed previousOwner, address indexed newOwner);
    event LandUpdated(uint256 indexed landId, string newLocation, uint256 newSize);
    event LandUnregistered(uint256 indexed landId);

    // Modifiers
    modifier onlyLandOwner(uint256 _landId) {
        require(lands[_landId].owner == msg.sender, "Only the land owner can perform this action");
        _;
    }

    modifier landExists(uint256 _landId) {
        require(_landId > 0 && _landId <= landCount, "Land does not exist");
        _;
    }

    // Register a new land
    function registerLand(string memory _location, uint256 _size) public {
        require(bytes(_location).length > 0, "Location cannot be empty");
        require(_size > 0, "Size must be greater than 0");

        landCount++;
        lands[landCount] = Land({
            owner: msg.sender,
            location: _location,
            size: _size,
            isRegistered: true
        });
        
        emit LandRegistered(landCount, msg.sender, _location, _size);
    }

    // Transfer land ownership
    function transferOwnership(uint256 _landId, address _newOwner) 
        public 
        landExists(_landId)
        onlyLandOwner(_landId) 
    {
        require(_newOwner != address(0), "Invalid address");
        require(_newOwner != msg.sender, "Cannot transfer to yourself");

        Land storage land = lands[_landId];
        address previousOwner = land.owner;
        land.owner = _newOwner;
        
        emit OwnershipTransferred(_landId, previousOwner, _newOwner);
    }

    // Update land details
    function updateLandDetails(uint256 _landId, string memory _newLocation, uint256 _newSize) 
        public 
        landExists(_landId)
        onlyLandOwner(_landId) 
    {
        require(bytes(_newLocation).length > 0, "Location cannot be empty");
        require(_newSize > 0, "Size must be greater than 0");

        Land storage land = lands[_landId];
        land.location = _newLocation;
        land.size = _newSize;
        
        emit LandUpdated(_landId, _newLocation, _newSize);
    }

    // Unregister a land (Soft Delete)
    function unregisterLand(uint256 _landId) 
        public 
        landExists(_landId)
        onlyLandOwner(_landId) 
    {
        Land storage land = lands[_landId];
        require(land.isRegistered, "Land is already unregistered");
        
        land.isRegistered = false;
        
        emit LandUnregistered(_landId);
    }

    // Get land details
    function getLand(uint256 _landId) 
        public 
        view 
        landExists(_landId)
        returns (address, string memory, uint256, bool) 
    {
        Land memory land = lands[_landId];
        return (land.owner, land.location, land.size, land.isRegistered);
    }
}