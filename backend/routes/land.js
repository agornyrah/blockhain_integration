const express = require('express');
const router = express.Router();
const blockchainService = require('../services/blockchainService');
const { isAuthenticated } = require('../middleware/auth');

// Initialize blockchain service with admin key
const initBlockchainService = async (req, res, next) => {
  try {
    if (!process.env.ADMIN_PRIVATE_KEY) {
      throw new Error('ADMIN_PRIVATE_KEY is not set in environment variables');
    }
    
    const initialized = await blockchainService.initialize(process.env.ADMIN_PRIVATE_KEY);
    if (!initialized) {
      throw new Error('Failed to initialize blockchain service');
    }
    next();
  } catch (error) {
    console.error('Blockchain service initialization error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to initialize blockchain service',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// Apply blockchain initialization to all routes
router.use(initBlockchainService);

// Register a new land
router.post('/', isAuthenticated, async (req, res) => {
  try {
    const { location, size } = req.body;
    
    // Validate input
    if (!location || !size) {
      return res.status(400).json({ 
        success: false, 
        error: 'Location and size are required' 
      });
    }

    // Register land on blockchain
    const result = await blockchainService.registerLand(location, size);
    
    if (!result.success) {
      return res.status(500).json({ 
        success: false, 
        error: result.error 
      });
    }

    // Here you would typically save to your database as well
    // const dbResult = await saveToDatabase({
    //   id: result.landId,
    //   owner: req.user.address, // Assuming user has an address field
    //   location,
    //   size,
    //   transactionHash: result.transactionHash
    // });

    res.json({
      success: true,
      landId: result.landId,
      transactionHash: result.transactionHash
    });
  } catch (error) {
    console.error('Error registering land:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to register land' 
    });
  }
});

// Transfer land ownership
router.post('/:id/transfer', isAuthenticated, async (req, res) => {
  try {
    const { id } = req.params;
    const { to } = req.body;
    
    if (!to) {
      return res.status(400).json({ 
        success: false, 
        error: 'Recipient address is required' 
      });
    }

    // Transfer ownership on blockchain
    const result = await blockchainService.transferOwnership(id, to);
    
    if (!result.success) {
      return res.status(500).json({ 
        success: false, 
        error: result.error 
      });
    }

    // Here you would typically update your database
    // await updateOwnershipInDatabase(id, to, result.transactionHash);

    res.json({
      success: true,
      transactionHash: result.transactionHash
    });
  } catch (error) {
    console.error('Error transferring land:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to transfer land ownership' 
    });
  }
});

// Get land details
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const land = await blockchainService.getLand(id);
    
    if (!land) {
      return res.status(404).json({ 
        success: false, 
        error: 'Land not found' 
      });
    }

    res.json({
      success: true,
      data: land
    });
  } catch (error) {
    console.error('Error fetching land details:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to fetch land details' 
    });
  }
});

// Update land details
router.put('/:id', isAuthenticated, async (req, res) => {
  try {
    const { id } = req.params;
    const { location, size } = req.body;
    
    // Validate input
    if (!location && !size) {
      return res.status(400).json({ 
        success: false, 
        error: 'At least one field (location or size) is required' 
      });
    }

    // Get current land details
    const currentLand = await blockchainService.getLand(id);
    if (!currentLand) {
      return res.status(404).json({ 
        success: false, 
        error: 'Land not found' 
      });
    }

    // Check if the requester is the owner
    // Note: In a real app, you'd compare with the logged-in user's address
    // if (currentLand.owner.toLowerCase() !== req.user.address.toLowerCase()) {
    //   return res.status(403).json({ 
    //     success: false, 
    //     error: 'Not authorized to update this land' 
    //   });
    // }

    // Update land on blockchain
    const result = await blockchainService.updateLandDetails(
      id, 
      location || currentLand.location, 
      size || currentLand.size
    );
    
    if (!result.success) {
      return res.status(500).json({ 
        success: false, 
        error: result.error 
      });
    }

    // Here you would typically update your database
    // await updateLandInDatabase(id, { location, size }, result.transactionHash);

    res.json({
      success: true,
      transactionHash: result.transactionHash
    });
  } catch (error) {
    console.error('Error updating land:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to update land' 
    });
  }
});

// Get all lands (paginated)
router.get('/', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    
    // Get total land count
    const total = await blockchainService.getLandCount();
    
    // In a real app, you'd fetch paginated data from your database
    // For now, we'll just return the count
    
    res.json({
      success: true,
      data: {
        total,
        page,
        limit,
        // In a real app, you'd include the actual lands data here
        // lands: await getLandsFromDatabase(page, limit)
      }
    });
  } catch (error) {
    console.error('Error fetching lands:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to fetch lands' 
    });
  }
});

module.exports = router;
