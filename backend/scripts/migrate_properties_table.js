const { db } = require('../db');

/**
 * Migration script to add new columns to properties table for multi-step registration
 * This script can be run safely multiple times - it checks if columns exist before adding them
 */

function migratePropertiesTable() {
  return new Promise((resolve, reject) => {
    console.log('Starting properties table migration...');

    // First, get the current table structure
    db.all("PRAGMA table_info(properties)", (err, columns) => {
      if (err) {
        console.error('Error checking table structure:', err);
        return reject(err);
      }

      const existingColumns = columns.map(col => col.name);
      console.log('Existing columns:', existingColumns);

      // Define new columns to add
      const newColumns = [
        { name: 'description', type: 'TEXT' },
        { name: 'owner_details', type: 'TEXT' }, // JSON string
        { name: 'additional_notes', type: 'TEXT' },
        { name: 'documents', type: 'TEXT' }, // JSON string for document paths
        { name: 'gps_coordinates', type: 'TEXT' } // For future use
      ];

      // Filter out columns that already exist
      const columnsToAdd = newColumns.filter(col => !existingColumns.includes(col.name));

      if (columnsToAdd.length === 0) {
        console.log('All columns already exist. No migration needed.');
        return resolve('No migration needed');
      }

      console.log('Adding columns:', columnsToAdd.map(col => col.name));

      // Add columns one by one
      let completed = 0;
      const total = columnsToAdd.length;

      columnsToAdd.forEach(column => {
        const alterQuery = `ALTER TABLE properties ADD COLUMN ${column.name} ${column.type}`;
        
        db.run(alterQuery, (err) => {
          if (err) {
            console.error(`Error adding column ${column.name}:`, err);
            return reject(err);
          }

          console.log(`✓ Added column: ${column.name}`);
          completed++;

          if (completed === total) {
            console.log('Migration completed successfully!');
            resolve('Migration completed');
          }
        });
      });
    });
  });
}

// Run migration if this file is executed directly
if (require.main === module) {
  migratePropertiesTable()
    .then(result => {
      console.log(result);
      process.exit(0);
    })
    .catch(error => {
      console.error('Migration failed:', error);
      process.exit(1);
    });
}

module.exports = { migratePropertiesTable };
