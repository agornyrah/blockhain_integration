require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const session = require('express-session');
const SQLiteStore = require('connect-sqlite3')(session);
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3001;

// SQLite DB setup
const dbFile = path.join(__dirname, 'landchain.sqlite');
const db = new sqlite3.Database(dbFile);

// Create database tables
db.serialize(() => {
  // Create sessions table for SQLiteStore
  db.run(`CREATE TABLE IF NOT EXISTS sessions (
    session_id TEXT PRIMARY KEY,
    expires INTEGER,
    data TEXT
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE,
    email TEXT UNIQUE,
    password_hash TEXT,
    role TEXT,
    first_name TEXT,
    last_name TEXT,
    address TEXT,
    phone TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS properties (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    property_id TEXT UNIQUE,
    owner_id INTEGER,
    address TEXT,
    size TEXT,
    type TEXT,
    status TEXT DEFAULT 'pending_verification',
    commissioner_id INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    blockchain_tx_hash TEXT,
    blockchain_land_id TEXT,
    blockchain_status TEXT DEFAULT 'not_registered',
    owner_details TEXT,
    documents TEXT,
    additional_notes TEXT,
    approved_by_commissioner BOOLEAN DEFAULT 0,
    rejection_reason TEXT
  )`);

  // Add columns if they don't exist (Migration for existing DBs)
  const columnsToAdd = [
    { name: 'blockchain_tx_hash', type: 'TEXT' },
    { name: 'blockchain_land_id', type: 'TEXT' },
    { name: 'blockchain_status', type: 'TEXT DEFAULT "not_registered"' },
    { name: 'owner_details', type: 'TEXT' },
    { name: 'documents', type: 'TEXT' },
    { name: 'additional_notes', type: 'TEXT' },
    { name: 'approved_by_commissioner', type: 'BOOLEAN DEFAULT 0' },
    { name: 'rejection_reason', type: 'TEXT' }
  ];

  columnsToAdd.forEach(col => {
    db.run(`ALTER TABLE properties ADD COLUMN ${col.name} ${col.type}`, (err) => {
      // Ignore error if column already exists
      if (err && !err.message.includes('duplicate column name')) {
        console.error(`Error adding column ${col.name}:`, err);
      }
    });
  });

  // Check for blockchain_tx_hash in transfers table
  db.run(`ALTER TABLE transfers ADD COLUMN blockchain_tx_hash TEXT`, (err) => {
    if (err && !err.message.includes('duplicate column name')) {
      console.error('Error adding blockchain_tx_hash to transfers:', err);
    }
  });

  db.run(`CREATE TABLE IF NOT EXISTS ownership_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    property_id TEXT,
    from_user_id INTEGER,
    to_user_id INTEGER,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS transfers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    property_id TEXT,
    from_user_id INTEGER,
    to_user_id INTEGER,
    status TEXT DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    approved_at TIMESTAMP
  )`);
});

// Middleware setup
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true
}));

app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// Session configuration
app.use(session({
  store: new SQLiteStore({
    db: 'sessions.sqlite',
    dir: __dirname
  }),
  secret: process.env.SESSION_SECRET || 'your-secret-key',
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: process.env.NODE_ENV === 'production',
    maxAge: 1000 * 60 * 60 * 24 // 1 day
  }
}));

// Serve static files from frontend
app.use(express.static(path.join(__dirname, '../frontend')));

// Import routes
const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const propertyRoutes = require('./routes/properties');
const transferRoutes = require('./routes/transfers');
const landRoutes = require('./routes/land');
const uploadRoutes = require('./routes/uploads');
const complaintsRoutes = require('./routes/complaints');

// Use routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/properties', propertyRoutes);
app.use('/api/transfers', transferRoutes);
app.use('/api/lands', landRoutes);
app.use('/api/uploads', uploadRoutes);
app.use('/api/complaints', complaintsRoutes);

// Serve uploaded documents with authentication
app.get('/api/documents/:filename', (req, res) => {
  const filename = req.params.filename;
  const filePath = path.join(__dirname, 'uploads', 'documents', filename);

  // Check if file exists
  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: 'Document not found' });
  }

  // Optional: Add authentication check here if needed
  // For now, we'll serve the file directly
  res.sendFile(filePath);
});

// Fallback for SPA - must be after all other routes
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/pages/home.html'));
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Error:', err);
  res.status(500).json({
    success: false,
    error: process.env.NODE_ENV === 'development' ? err.message : 'Internal Server Error'
  });
});

app.listen(PORT, () => {
  console.log(`🚀 LandChain backend (SQLite) running on http://localhost:${PORT}`);
});
