const express = require('express');
const { db } = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// Get user by email
router.get('/email/:email', requireAuth, (req, res) => {
  const { email } = req.params;
  
  if (!email) {
    return res.status(400).json({ 
      success: false, 
      error: 'Email parameter is required' 
    });
  }

  const query = `
    SELECT id, email, first_name, last_name, role, created_at
    FROM users 
    WHERE email = ?
    LIMIT 1
  `;

  db.get(query, [email], (err, user) => {
    if (err) {
      console.error('Error looking up user by email:', err);
      return res.status(500).json({ 
        success: false, 
        error: 'Database error while looking up user' 
      });
    }

    if (!user) {
      return res.status(404).json({ 
        success: false, 
        error: 'User not found with the provided email' 
      });
    }

    res.json({ 
      success: true, 
      user: user 
    });
  });
});

// --- Search Users by username/email ---
router.get('/search', requireAuth, (req, res) => {
  const query = req.query.q;
  if (!query) {
    return res.status(400).json({ success: false, error: 'Search query required' });
  }
  const searchQuery = `
    SELECT id, username, email, first_name, last_name, role
    FROM users
    WHERE username LIKE ? OR email LIKE ?
    LIMIT 10
  `;
  const searchTerm = `%${query}%`;
  db.all(searchQuery, [searchTerm, searchTerm], (err, users) => {
    if (err) return res.status(500).json({ success: false, error: err.message });
    res.json({ success: true, users: users || [] });
  });
});

// Get current user's profile
router.get('/me', requireAuth, async (req, res) => {
  try {
    db.get('SELECT * FROM users WHERE id = ?', [req.session.user.id], (err, user) => {
      if (err) return res.status(500).json({ success: false, error: err.message });
      if (!user) return res.status(404).json({ success: false, error: 'User not found' });
      const { password_hash, ...userData } = user;
      res.json({ success: true, user: userData });
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Update current user's profile
router.patch('/me', requireAuth, async (req, res) => {
  const { first_name, last_name, phone, address } = req.body;
  if (!first_name && !last_name && !phone && !address) {
    return res.status(400).json({ success: false, error: 'No fields to update' });
  }
  const updates = [];
  const params = [];
  if (first_name !== undefined) { updates.push('first_name = ?'); params.push(first_name); }
  if (last_name !== undefined) { updates.push('last_name = ?'); params.push(last_name); }
  if (phone !== undefined) { updates.push('phone = ?'); params.push(phone); }
  if (address !== undefined) { updates.push('address = ?'); params.push(address); }
  params.push(req.session.user.id);
  const sql = `UPDATE users SET ${updates.join(', ')} WHERE id = ?`;
  try {
    db.run(sql, params, function (err) {
      if (err) return res.status(500).json({ success: false, error: err.message });
      res.json({ success: true });
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Get user by id (public info)
router.get('/:id', async (req, res) => {
  try {
    db.get('SELECT * FROM users WHERE id = ?', [req.params.id], (err, user) => {
      if (err) return res.status(500).json({ success: false, error: err.message });
      if (!user) return res.status(404).json({ success: false, error: 'User not found' });
      const { password_hash, ...userData } = user;
      res.json({ success: true, user: userData });
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Delete user (admin only) with cascading deletion of related data
router.delete('/:id', requireAuth, async (req, res) => {
  const userId = req.params.id;
  console.log('Delete user endpoint hit:', {
    userId: userId,
    sessionUser: req.session.user,
    method: req.method,
    url: req.originalUrl
  });

  // Only allow admins to delete users
  if (req.session.user.role !== 'admin') {
    console.log('Permission denied: Not an admin');
    return res.status(403).json({ success: false, error: 'Forbidden: Only administrators can delete users' });
  }
  
  // Prevent deleting self
  if (userId === req.session.user.id) {
    return res.status(400).json({ success: false, error: 'Cannot delete your own account' });
  }
  
  try {
    // Start a transaction to ensure all deletes succeed or fail together
    await db.run('BEGIN TRANSACTION');
    
    // 1. Delete related properties
    await db.run('DELETE FROM properties WHERE owner_id = ?', [userId]);
    console.log(`Deleted properties for user ${userId}`);
    
    // 2. Delete related ownership history
    await db.run('DELETE FROM ownership_history WHERE from_user_id = ? OR to_user_id = ?', 
      [userId, userId]);
    console.log(`Deleted ownership history for user ${userId}`);
    
    // 3. Delete related transfers
    await db.run('DELETE FROM transfers WHERE from_user_id = ? OR to_user_id = ?', 
      [userId, userId]);
    console.log(`Deleted transfer records for user ${userId}`);
    
    // 4. Finally, delete the user
    const result = await db.run('DELETE FROM users WHERE id = ?', [userId]);
    
    if (result.changes === 0) {
      await db.run('ROLLBACK');
      return res.status(404).json({ success: false, error: 'User not found' });
    }
    
    await db.run('COMMIT');
    console.log(`Successfully deleted user ${userId} and all related data`);
    res.json({ 
      success: true, 
      message: 'User and all related data deleted successfully' 
    });
    
  } catch (err) {
    await db.run('ROLLBACK');
    console.error('Error during user deletion:', err);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to delete user and related data',
      details: process.env.NODE_ENV === 'development' ? err.message : undefined
    });
  }
});

// Change user role (admin only)
router.post('/:id/role', requireAuth, (req, res) => {
  const { role } = req.body;
  
  // Only allow admins to change roles
  if (req.session.user.role !== 'admin') {
    return res.status(403).json({ success: false, error: 'Forbidden: Only administrators can change user roles' });
  }
  
  // Validate role
  const validRoles = ['user', 'admin', 'commissioner'];
  if (!role || !validRoles.includes(role)) {
    return res.status(400).json({ 
      success: false, 
      error: `Invalid role. Must be one of: ${validRoles.join(', ')}` 
    });
  }
  
  // Prevent changing your own role
  if (req.params.id === req.session.user.id) {
    return res.status(400).json({ 
      success: false, 
      error: 'Cannot change your own role' 
    });
  }
  
  db.run(
    'UPDATE users SET role = ? WHERE id = ?',
    [role, req.params.id],
    function(err) {
      if (err) {
        console.error('Error updating user role:', err);
        return res.status(500).json({ success: false, error: 'Failed to update user role' });
      }
      
      if (this.changes === 0) {
        return res.status(404).json({ success: false, error: 'User not found' });
      }
      
      res.json({ 
        success: true, 
        message: `User role updated to ${role}`,
        userId: req.params.id,
        newRole: role
      });
    }
  );
});

// --- Get all users ---
router.get('/', requireAuth, (req, res) => {
  if (!['admin', 'commissioner'].includes(req.session.user.role)) {
    return res.status(403).json({ success: false, error: 'Forbidden' });
  }
  db.all('SELECT id, username, email, first_name, last_name, role, phone FROM users', [], (err, users) => {
    if (err) return res.status(500).json({ success: false, error: err.message });
    res.json({ success: true, users });
  });
});

module.exports = router;