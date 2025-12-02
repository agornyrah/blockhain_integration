const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, 'backend', 'landchain.sqlite');
const db = new sqlite3.Database(dbPath);

console.log('Checking database at:', dbPath);

db.all('SELECT property_id, blockchain_tx_hash, blockchain_status FROM properties', [], (err, rows) => {
    if (err) {
        console.error('Error:', err);
    } else {
        console.log('Properties found:', rows.length);
        console.log(JSON.stringify(rows, null, 2));
    }
});
