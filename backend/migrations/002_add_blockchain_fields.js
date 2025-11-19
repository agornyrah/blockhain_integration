const fs = require('fs');
const path = require('path');

// Migration: Add blockchain-related fields to the database
module.exports = {
  up: (db) => {
    return new Promise((resolve, reject) => {
      try {
        // Add blockchain fields to properties table
        db.serialize(() => {
          // Add blockchain-related columns to properties table
          db.run(`
            ALTER TABLE properties 
            ADD COLUMN blockchain_tx_hash TEXT,
            ADD COLUMN blockchain_token_id TEXT,
            ADD COLUMN document_ipfs_hash TEXT,
            ADD COLUMN metadata_ipfs_hash TEXT,
            ADD COLUMN is_on_blockchain BOOLEAN DEFAULT 0,
            ADD COLUMN blockchain_status TEXT DEFAULT 'pending',
            ADD COLUMN last_synced_block INTEGER DEFAULT 0
          `);

          // Create blockchain transactions table
          db.run(`
            CREATE TABLE IF NOT EXISTS blockchain_transactions (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              tx_hash TEXT UNIQUE NOT NULL,
              land_id INTEGER,
              from_address TEXT,
              to_address TEXT,
              type TEXT NOT NULL, -- 'registration', 'transfer', 'update'
              status TEXT DEFAULT 'pending', -- 'pending', 'confirmed', 'failed'
              block_number INTEGER,
              gas_used TEXT,
              created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
              updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
              FOREIGN KEY (land_id) REFERENCES properties (id)
            )
          `);

          // Create index for faster lookups
          db.run('CREATE INDEX IF NOT EXISTS idx_blockchain_tx_hash ON properties(blockchain_tx_hash)');
          db.run('CREATE INDEX IF NOT EXISTS idx_blockchain_status ON properties(blockchain_status)');
          db.run('CREATE INDEX IF NOT EXISTS idx_tx_hash ON blockchain_transactions(tx_hash)');
          db.run('CREATE INDEX IF NOT EXISTS idx_tx_land_id ON blockchain_transactions(land_id)');
          db.run('CREATE INDEX IF NOT EXISTS idx_tx_status ON blockchain_transactions(status)');

          console.log('Successfully applied migration: Added blockchain fields');
          resolve();
        });
      } catch (error) {
        console.error('Error applying migration:', error);
        reject(error);
      }
    });
  },

  down: (db) => {
    return new Promise((resolve, reject) => {
      try {
        // Note: In a production environment, you might want to back up data before dropping columns
        db.serialize(() => {
          // Drop the blockchain_transactions table
          db.run('DROP TABLE IF EXISTS blockchain_transactions');
          
          // Create a backup of the properties table
          db.run('ALTER TABLE properties RENAME TO properties_old');
          
          // Recreate the original properties table without blockchain fields
          db.run(`
            CREATE TABLE properties (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              property_id TEXT UNIQUE,
              owner_id INTEGER,
              address TEXT,
              size TEXT,
              type TEXT,
              status TEXT DEFAULT 'pending_verification',
              commissioner_id INTEGER,
              created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
              FOREIGN KEY (owner_id) REFERENCES users (id),
              FOREIGN KEY (commissioner_id) REFERENCES users (id)
            )
          `);
          
          // Copy data back (excluding blockchain fields)
          db.run(`
            INSERT INTO properties (
              id, property_id, owner_id, address, size, type, status, commissioner_id, created_at
            )
            SELECT 
              id, property_id, owner_id, address, size, type, status, commissioner_id, created_at
            FROM properties_old
          `);
          
          // Drop the old table
          db.run('DROP TABLE properties_old');
          
          console.log('Successfully reverted migration: Removed blockchain fields');
          resolve();
        });
      } catch (error) {
        console.error('Error reverting migration:', error);
        reject(error);
      }
    });
  }
};
