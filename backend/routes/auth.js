const express = require('express');
const bcrypt = require('bcrypt');
const { getUserByEmail, createUser } = require('../db');

const router = express.Router();

// Register
router.post('/register', async (req, res) => {
  const { fullname, email, phone, address, password } = req.body;
  // Always assign 'user' role for new registrations
  const role = 'user';
  if (!fullname || !email || !password) {
    return res.json({ success: false, error: 'Missing required fields' });
  }
  try {
    const existing = await getUserByEmail(email);
    if (existing) {
      return res.json({ success: false, error: 'Email already registered' });
    }
    const hash = await bcrypt.hash(password, 10);
    const user = await createUser({ fullname, email, phone, address, password: hash, role });
    req.session.user = { id: user.id, email, role };
    res.json({ success: true, user: { ...user, ...req.session.user } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Login
router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.json({ success: false, error: 'Missing email or password' });
  }
  try {
    const user = await getUserByEmail(email);
    if (!user) {
      return res.json({ success: false, error: 'Invalid email or password' });
    }
    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) {
      return res.json({ success: false, error: 'Invalid email or password' });
    }
    req.session.user = { id: user.id, first_name: user.first_name, last_name: user.last_name, email: user.email, role: user.role };
    res.json({ success: true, user: req.session.user });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Logout
router.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.json({ success: true });
  });
});

// Change password
router.post('/change-password', async (req, res) => {
  if (!req.session.user) {
    return res.status(401).json({ success: false, error: 'Unauthorized' });
  }
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword) {
    return res.status(400).json({ success: false, error: 'Missing current or new password' });
  }
  try {
    const user = await getUserByEmail(req.session.user.email);
    if (!user) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }
    const match = await bcrypt.compare(currentPassword, user.password_hash);
    if (!match) {
      return res.status(400).json({ success: false, error: 'Current password is incorrect' });
    }
    const hash = await bcrypt.hash(newPassword, 10);
    const db = require('../db').db;
    db.run('UPDATE users SET password_hash = ? WHERE id = ?', [hash, user.id], function (err) {
      if (err) return res.status(500).json({ success: false, error: err.message });
      res.json({ success: true });
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router; 