const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { db } = require('../db');

const router = express.Router();

// --- Direct Property Transfer ---
router.post('/direct', requireAuth, async (req, res) => {
  const { property_id, to_user_id, tx_hash } = req.body;

  if (!property_id || !to_user_id) {
    return res.status(400).json({ success: false, error: 'Missing required fields' });
  }

  try {
    // Start a database transaction
    await new Promise((resolve, reject) => {
      db.run('BEGIN TRANSACTION', (err) => {
        if (err) return reject(err);
        resolve();
      });
    });

    // Get property and verify ownership
    const property = await new Promise((resolve, reject) => {
      db.get('SELECT * FROM properties WHERE property_id = ?', [property_id], (err, row) => {
        if (err) return reject(err);
        resolve(row);
      });
    });

    if (!property) {
      throw new Error('Property not found');
    }

    if (property.owner_id !== req.session.user.id) {
      throw new Error('You are not the owner of this property');
    }

    // Check if recipient exists
    const recipient = await new Promise((resolve, reject) => {
      db.get('SELECT * FROM users WHERE id = ?', [to_user_id], (err, row) => {
        if (err) return reject(err);
        resolve(row);
      });
    });

    if (!recipient) {
      throw new Error('Recipient not found');
    }

    // Update property ownership
    await new Promise((resolve, reject) => {
      db.run(
        'UPDATE properties SET owner_id = ? WHERE property_id = ?',
        [to_user_id, property_id],
        (err) => {
          if (err) return reject(err);
          resolve();
        }
      );
    });

    // Create transfer record
    await new Promise((resolve, reject) => {
      db.run(
        `INSERT INTO transfers 
         (property_id, from_user_id, to_user_id, status, approved_at, blockchain_tx_hash)
         VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP, ?)`,
        [property_id, req.session.user.id, to_user_id, 'completed', tx_hash || null],
        (err) => {
          if (err) return reject(err);
          resolve();
        }
      );
    });

    // Add to ownership history
    await new Promise((resolve, reject) => {
      db.run(
        'INSERT INTO ownership_history (property_id, from_user_id, to_user_id) VALUES (?, ?, ?)',
        [property_id, req.session.user.id, to_user_id],
        (err) => {
          if (err) return reject(err);
          resolve();
        }
      );
    });

    // Commit the transaction
    await new Promise((resolve, reject) => {
      db.run('COMMIT', (err) => {
        if (err) return reject(err);
        resolve();
      });
    });

    res.json({
      success: true,
      message: 'Property transferred successfully'
    });

  } catch (error) {
    // Rollback on error
    await new Promise((resolve) => {
      db.run('ROLLBACK', () => resolve());
    });

    console.error('Error in direct transfer:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to process transfer'
    });
  }
});

// --- Get All Transfers (Admin Only) ---
router.get('/', requireAuth, (req, res) => {
  if (req.session.user.role !== 'admin') {
    return res.status(403).json({ success: false, error: 'Forbidden: Admin access required' });
  }
  db.all(`SELECT t.*, 
            u1.username as from_username, u1.first_name as from_first_name, u1.last_name as from_last_name,
            u2.username as to_username, u2.first_name as to_first_name, u2.last_name as to_last_name,
            p.address as property_address, p.size as property_size, p.type as property_type
            FROM transfers t
            LEFT JOIN users u1 ON t.from_user_id = u1.id
            LEFT JOIN users u2 ON t.to_user_id = u2.id
            LEFT JOIN properties p ON t.property_id = p.property_id
            ORDER BY t.created_at DESC`, [], (err, transfers) => {
    if (err) return res.status(500).json({ success: false, error: err.message });
    res.json({ success: true, transfers: transfers || [] });
  });
});

// --- Get Current User's Transfers ---
router.get('/my', requireAuth, (req, res) => {
  db.all(`SELECT t.*, u1.username as from_username, u2.username as to_username, u1.email as from_email, u2.email as to_email, p.address as property_address, p.size as property_size, p.type as property_type, p.status as property_status
            FROM transfers t
            LEFT JOIN users u1 ON t.from_user_id = u1.id
            LEFT JOIN users u2 ON t.to_user_id = u2.id
            LEFT JOIN properties p ON t.property_id = p.property_id
            WHERE t.from_user_id = ? OR t.to_user_id = ?
            ORDER BY t.created_at DESC`,
    [req.session.user.id, req.session.user.id], (err, transfers) => {
      if (err) return res.status(500).json({ success: false, error: err.message });
      res.json({ success: true, transfers });
    });
});

// --- Create Transfer Request (Traditional with Commissioner Approval) ---
router.post('/', requireAuth, (req, res) => {
  const { property_id, to_user_id } = req.body;
  if (!property_id || !to_user_id) return res.status(400).json({ success: false, error: 'Missing fields' });

  // Check if this is a blockchain transfer (should use /direct endpoint instead)
  if (req.body.tx_hash) {
    return res.status(400).json({
      success: false,
      error: 'Use /api/transfers/direct for blockchain transfers'
    });
  }

  db.get('SELECT * FROM properties WHERE property_id = ?', [property_id], (err, property) => {
    if (err || !property) return res.status(404).json({ success: false, error: 'Property not found' });
    if (property.owner_id !== req.session.user.id) return res.status(403).json({ success: false, error: 'Not the owner' });
    if (property.status !== 'registered') return res.status(400).json({ success: false, error: 'Property must be registered to transfer' });

    // Check for pending transfers (both traditional and blockchain)
    db.get('SELECT * FROM transfers WHERE property_id = ? AND (status = ? OR blockchain_status = ?)',
      [property_id, 'pending', 'pending'],
      (err, existingTransfer) => {
        if (existingTransfer) {
          return res.status(400).json({
            success: false,
            error: 'A pending transfer already exists for this property.'
          });
        }

        db.get('SELECT * FROM users WHERE id = ?', [to_user_id], (err, toUser) => {
          if (err || !toUser) return res.status(404).json({ success: false, error: 'Recipient user not found' });

          db.run('INSERT INTO transfers (property_id, from_user_id, to_user_id, status, blockchain_status) VALUES (?, ?, ?, ?, ?)',
            [property_id, req.session.user.id, to_user_id, 'pending', 'not_applicable'],
            function (err) {
              if (err) return res.status(500).json({ success: false, error: err.message });
              res.json({ success: true, transfer_id: this.lastID });
            }
          );
        });
      }
    );
  });
});

// --- Get All Pending Transfers (Commissioner) ---
router.get('/pending', requireAuth, (req, res) => {
  if (req.session.user.role !== 'commissioner') return res.status(403).json({ success: false, error: 'Forbidden' });
  db.all(`SELECT t.*, p.address, u1.username as from_username, u2.username as to_username
            FROM transfers t
            LEFT JOIN properties p ON t.property_id = p.property_id
            LEFT JOIN users u1 ON t.from_user_id = u1.id
            LEFT JOIN users u2 ON t.to_user_id = u2.id
            WHERE t.status = 'pending'`, [], (err, rows) => {
    if (err) return res.status(500).json({ success: false, error: err.message });
    res.json({ success: true, transfers: rows });
  });
});

// --- Approve Transfer (Commissioner) ---
router.patch('/:id/approve', requireAuth, (req, res) => {
  if (req.session.user.role !== 'commissioner') return res.status(403).json({ success: false, error: 'Forbidden' });
  const transferId = req.params.id;
  db.get('SELECT * FROM transfers WHERE id = ?', [transferId], (err, transfer) => {
    if (err || !transfer) return res.status(404).json({ success: false, error: 'Transfer not found' });
    if (transfer.status !== 'pending') return res.status(400).json({ success: false, error: 'Transfer not pending' });
    db.serialize(() => {
      db.run('UPDATE properties SET owner_id = ? WHERE property_id = ?', [transfer.to_user_id, transfer.property_id], function (err) {
        if (err) return res.status(500).json({ success: false, error: err.message });
        db.run('UPDATE transfers SET status = ?, approved_at = CURRENT_TIMESTAMP WHERE id = ?', ['approved', transferId], function (err) {
          if (err) return res.status(500).json({ success: false, error: err.message });
          db.run('INSERT INTO ownership_history (property_id, from_user_id, to_user_id) VALUES (?, ?, ?)',
            [transfer.property_id, transfer.from_user_id, transfer.to_user_id],
            function (err) {
              if (err) return res.status(500).json({ success: false, error: err.message });
              res.json({ success: true });
            });
        });
      });
    });
  });
});

// --- Get Transfer by ID ---
router.get('/:id', requireAuth, (req, res) => {
  const transferId = req.params.id;
  db.get('SELECT * FROM transfers WHERE id = ?', [transferId], (err, transfer) => {
    if (err) return res.status(500).json({ success: false, error: err.message });
    if (!transfer) return res.status(404).json({ success: false, error: 'Transfer not found' });
    res.json({ success: true, transfer });
  });
});

module.exports = router;