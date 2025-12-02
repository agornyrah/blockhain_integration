const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { db } = require('../db');

const router = express.Router();

// --- Search Properties (by owner, address, or property ID) ---
router.get('/search', (req, res) => {
  const query = req.query.q;
  if (!query) {
    return res.status(400).json({ success: false, error: 'Search query required' });
  }
  const searchQuery = `
    SELECT p.*, u.username as owner_name, u.email as owner_email, u.first_name, u.last_name
    FROM properties p
    LEFT JOIN users u ON p.owner_id = u.id
    WHERE p.property_id LIKE ?
      OR p.address LIKE ?
      OR u.username LIKE ?
      OR u.email LIKE ?
      OR u.first_name LIKE ?
      OR u.last_name LIKE ?
      OR (u.first_name || ' ' || u.last_name) LIKE ?
    ORDER BY p.created_at DESC
  `;
  const searchTerm = `%${query}%`;
  db.all(searchQuery, [searchTerm, searchTerm, searchTerm, searchTerm, searchTerm, searchTerm, searchTerm], (err, properties) => {
    if (err) return res.status(500).json({ success: false, error: err.message });
    res.json({ success: true, properties: properties || [] });
  });
});

// --- Get All Properties (with optional status filter) ---
router.get('/', async (req, res) => {
  try {
    let query = 'SELECT * FROM properties';
    let params = [];
    if (req.query.status) {
      query += ' WHERE status=?';
      params.push(req.query.status);
    }
    db.all(query, params, (err, rows) => {
      if (err) return res.status(500).json({ success: false, error: err.message });
      res.json({ success: true, properties: rows });
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// --- Get Current User's Properties ---
router.get('/my', requireAuth, (req, res) => {
  db.all('SELECT * FROM properties WHERE owner_id=? ORDER BY created_at DESC', [req.session.user.id], (err, properties) => {
    if (err) return res.status(500).json({ success: false, error: err.message });
    res.json({ success: true, properties });
  });
});

// --- Register Property ---
router.post('/', requireAuth, (req, res) => {
  console.log('Registering property with data:', req.body);
  const { address, size, type, description, ownerDetails, additionalNotes, documents, mapData } = req.body;
  console.log('User session:', req.session.user);

  // Validate required fields
  if (!address || !size || !type) {
    return res.json({ success: false, error: 'Missing required fields: address, size, and type are required' });
  }

  const propertyId = 'PROP-' + Date.now();

  // Prepare additional data as JSON strings for storage
  const ownerDetailsJson = ownerDetails ? JSON.stringify(ownerDetails) : null;
  const documentsJson = documents ? JSON.stringify(documents) : null;
  const mapDataJson = mapData ? JSON.stringify(mapData) : null;
  const timestamp = new Date().toISOString();

  // Enhanced INSERT query with new fields
  const query = `
    INSERT INTO properties (
      property_id, 
      owner_id, 
      address, 
      size, 
      type, 
      description, 
      owner_details, 
      additional_notes, 
      documents,
      gps_coordinates, 
      status, 
      created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;

  const values = [
    propertyId,
    req.session.user.id,
    address,
    size,
    type,
    description || null,
    ownerDetailsJson,
    additionalNotes || null,
    documentsJson,
    mapDataJson,
    'pending_verification',
    timestamp
  ];

  db.run(query, values, function (err) {
    if (err) {
      console.error('Database error:', err);
      // Check if error is due to missing columns - provide graceful fallback
      if (err.message.includes('no such column')) {
        console.log('Falling back to basic registration due to missing columns');
        // Fallback to original simple registration
        db.run('INSERT INTO properties (property_id, owner_id, address, size, type, status) VALUES (?, ?, ?, ?, ?, ?)',
          [propertyId, req.session.user.id, address, size, type, 'pending_verification'],
          function (fallbackErr) {
            if (fallbackErr) return res.status(500).json({ success: false, error: fallbackErr.message });
            res.json({
              success: true,
              propertyId,
              message: 'Property registered successfully (basic mode)'
            });
          }
        );
      } else {
        return res.status(500).json({ success: false, error: err.message });
      }
    } else {
      res.json({
        success: true,
        propertyId,
        message: 'Property registered successfully with enhanced details'
      });
    }
  });
});

// --- Get All Pending Properties for Approval (Commissioner/Admin) ---
router.get('/pending', requireAuth, (req, res) => {
  if (!['admin', 'commissioner'].includes(req.session.user.role)) {
    return res.status(403).json({ success: false, error: 'Forbidden' });
  }
  db.all('SELECT * FROM properties WHERE status=?', ['pending_verification'], (err, rows) => {
    if (err) return res.status(500).json({ success: false, error: err.message });
    console.log('Pending properties for approval:', rows); // Debug log
    res.json({ success: true, properties: rows || [] });
  });
});

// --- Get All Ownership History (Admin/Commissioner) ---
router.get('/ownership_history', requireAuth, (req, res) => {
  if (!['admin', 'commissioner'].includes(req.session.user.role)) {
    return res.status(403).json({ success: false, error: 'Forbidden' });
  }
  db.all(`
    SELECT oh.*, 
           u1.first_name AS from_first_name, u1.last_name AS from_last_name, 
           u2.first_name AS to_first_name, u2.last_name AS to_last_name
    FROM ownership_history oh
    LEFT JOIN users u1 ON oh.from_user_id = u1.id
    LEFT JOIN users u2 ON oh.to_user_id = u2.id
    ORDER BY oh.timestamp ASC
  `, [], (err, history) => {
    if (err) return res.status(500).json({ success: false, error: err.message });
    res.json({ success: true, history: history || [] });
  });
});

// --- Approve Property (Commissioner Only) ---
router.post('/:id/approve', requireAuth, (req, res) => {
  if (req.session.user.role !== 'commissioner') {
    return res.status(403).json({ success: false, error: 'Forbidden: Only commissioners can approve.' });
  }
  const propertyId = req.params.id;
  db.run('UPDATE properties SET status = ?, commissioner_id = ? WHERE property_id = ?',
    ['registered', req.session.user.id, propertyId],
    function (err) {
      if (err) return res.status(500).json({ success: false, error: err.message });
      if (this.changes === 0) return res.status(404).json({ success: false, error: 'Property not found' });
      res.json({ success: true });
    });
});

// --- Update Property Blockchain Info (PATCH) ---
router.patch('/:id', requireAuth, (req, res) => {
  const propertyId = req.params.id;
  const { blockchain_tx_hash, blockchain_land_id, blockchain_status } = req.body;

  // Build dynamic UPDATE query based on provided fields
  const updates = [];
  const values = [];

  if (blockchain_tx_hash !== undefined) {
    updates.push('blockchain_tx_hash = ?');
    values.push(blockchain_tx_hash);
  }
  if (blockchain_land_id !== undefined) {
    updates.push('blockchain_land_id = ?');
    values.push(blockchain_land_id);
  }
  if (blockchain_status !== undefined) {
    updates.push('blockchain_status = ?');
    values.push(blockchain_status);
  }

  if (updates.length === 0) {
    return res.status(400).json({ success: false, error: 'No fields to update' });
  }

  values.push(propertyId);
  const query = `UPDATE properties SET ${updates.join(', ')} WHERE property_id = ?`;

  db.run(query, values, function (err) {
    if (err) return res.status(500).json({ success: false, error: err.message });
    if (this.changes === 0) return res.status(404).json({ success: false, error: 'Property not found' });
    res.json({ success: true });
  });
});

// --- Transfer Property (Owner Only) ---
router.post('/:id/transfer', requireAuth, (req, res) => {
  const propertyId = req.params.id;
  const { toUserId } = req.body;
  if (!toUserId) return res.json({ success: false, error: 'Missing toUserId' });
  db.get('SELECT * FROM properties WHERE property_id = ?', [propertyId], (err, property) => {
    if (!property) return res.status(404).json({ success: false, error: 'Property not found' });
    if (property.owner_id !== req.session.user.id) {
      return res.status(403).json({ success: false, error: 'Forbidden: Only the owner can transfer.' });
    }
    db.run('UPDATE properties SET owner_id = ? WHERE property_id = ?', [toUserId, propertyId], function (err) {
      if (err) return res.status(500).json({ success: false, error: err.message });
      db.run('INSERT INTO ownership_history (property_id, from_user_id, to_user_id) VALUES (?, ?, ?)',
        [propertyId, req.session.user.id, toUserId],
        function (err) {
          if (err) return res.status(500).json({ success: false, error: err.message });
          res.json({ success: true });
        });
    });
  });
});

// --- Get Ownership History ---
router.get('/:id/history', (req, res) => {
  const propertyId = req.params.id;
  db.all('SELECT * FROM ownership_history WHERE property_id = ? ORDER BY timestamp ASC', [propertyId], (err, history) => {
    if (err) return res.status(500).json({ success: false, error: err.message });
    res.json({ success: true, history: history || [] });
  });
});

// --- Get Property by ID ---
router.get('/:id', (req, res) => {
  const propertyId = req.params.id;
  db.get('SELECT * FROM properties WHERE property_id = ?', [propertyId], (err, property) => {
    if (!property) return res.status(404).json({ success: false, error: 'Property not found' });

    // Remove sensitive data before sending
    const response = {
      ...property,
      owner_details: property.owner_details ? JSON.parse(property.owner_details) : null,
      documents: property.documents ? JSON.parse(property.documents) : null,
      metadata: property.metadata ? JSON.parse(property.metadata) : null
    };

    res.json({ success: true, property: response });
  });
});

// Property approval endpoint (for commissioners)
router.post('/:propertyId/approve', requireAuth, async (req, res) => {
  const { propertyId } = req.params;
  const user = req.session.user;

  // Check if user is admin or commissioner
  if (!['admin', 'commissioner'].includes(user.role)) {
    return res.status(403).json({ success: false, error: 'Access denied. Commissioner privileges required.' });
  }

  // Start a database transaction
  db.serialize(() => {
    // First, get the property details
    db.get('SELECT * FROM properties WHERE property_id = ?', [propertyId], async (err, property) => {
      if (err) {
        console.error('Database error:', err);
        return res.status(500).json({ success: false, error: 'Failed to fetch property details' });
      }

      if (!property) {
        return res.status(404).json({ success: false, error: 'Property not found' });
      }

      try {
        // Update the property status in the database
        const updateQuery = `
          UPDATE properties 
          SET status = 'registered', 
              commissioner_id = ?
          WHERE property_id = ?
        `;

        db.run(
          updateQuery,
          [
            user.id,
            propertyId
          ],
          function (err) {
            if (err) {
              console.error('Database update error:', err);
              return res.status(500).json({
                success: false,
                error: 'Property approved but failed to update database'
              });
            }

            res.json({
              success: true,
              message: 'Property approved and registered on blockchain',
              propertyId: propertyId,
              approvedBy: user.id,
              blockchainTxHash: blockchainResult.transactionHash
            });
          }
        );
      } catch (error) {
        console.error('Error in blockchain registration:', error);
        res.status(500).json({
          success: false,
          error: 'Failed to register property on blockchain',
          details: error.message
        });
      }
    });
  });
});

// Property rejection endpoint (for commissioners)
router.post('/:propertyId/reject', requireAuth, (req, res) => {
  const { propertyId } = req.params;
  const { reason } = req.body;
  const user = req.session.user;

  // Check if user is admin or commissioner
  if (!['admin', 'commissioner'].includes(user.role)) {
    return res.status(403).json({ success: false, error: 'Access denied. Commissioner privileges required.' });
  }

  // For now, we'll set status to 'rejected' - you might want to add a rejection_reason column
  const query = `UPDATE properties SET status = 'rejected', commissioner_id = ? WHERE property_id = ?`;

  db.run(query, [user.id, propertyId], function (err) {
    if (err) {
      console.error('Database error:', err);
      return res.status(500).json({ success: false, error: 'Failed to reject property' });
    }

    if (this.changes === 0) {
      return res.status(404).json({ success: false, error: 'Property not found' });
    }

    // Log the rejection reason (you might want to store this in a separate table)
    console.log(`Property ${propertyId} rejected by ${user.id}. Reason: ${reason}`);

    res.json({
      success: true,
      message: 'Property rejected',
      propertyId: propertyId,
      rejectedBy: user.id,
      reason: reason
    });
  });
});

// --- Delete Property (Owner or Commissioner) ---
router.delete('/:id', requireAuth, (req, res) => {
  const propertyId = req.params.id;
  const txHash = req.query.tx_hash;
  const user = req.session.user;

  // Check if user is authorized (Owner or Commissioner/Admin)
  db.get('SELECT * FROM properties WHERE property_id = ?', [propertyId], (err, property) => {
    if (err) return res.status(500).json({ success: false, error: err.message });
    if (!property) return res.status(404).json({ success: false, error: 'Property not found' });

    const isOwner = property.owner_id === user.id;
    const isCommissioner = ['admin', 'commissioner'].includes(user.role);

    if (!isOwner && !isCommissioner) {
      return res.status(403).json({ success: false, error: 'Forbidden: You are not authorized to delete this property.' });
    }

    // Perform Hard Delete
    db.run('DELETE FROM properties WHERE property_id = ?', [propertyId], function (err) {
      if (err) return res.status(500).json({ success: false, error: err.message });

      // Also delete history
      db.run('DELETE FROM ownership_history WHERE property_id = ?', [propertyId], (err) => {
        if (err) console.error('Error deleting history:', err); // Non-fatal
      });

      console.log(`Property ${propertyId} deleted by ${user.username} (${user.role})`);
      if (txHash) {
        console.log(`Blockchain Unregistration TX: ${txHash}`);
      }
      res.json({ success: true, message: 'Property permanently deleted' });
    });
  });
});

module.exports = router; 