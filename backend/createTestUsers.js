const bcrypt = require('bcrypt');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

// Path to the SQLite database file
const dbFile = path.join(__dirname, 'landchain.sqlite');
const db = new sqlite3.Database(dbFile);

// Test users data
const testUsers = [
  {
    fullname: 'Admin User',
    email: 'admin@example.com',
    phone: '1234567890',
    address: '123 Admin St',
    password: 'admin123',
    role: 'admin'
  },
  {
    fullname: 'Commissioner User',
    email: 'commissioner@example.com',
    phone: '0987654321',
    address: '456 Commissioner Ave',
    password: 'commissioner123',
    role: 'commissioner'
  },
  {
    fullname: 'Regular User',
    email: 'user@example.com',
    phone: '5551234567',
    address: '789 User Blvd',
    password: 'user123',
    role: 'user'
  }
];

async function createTestUsers() {
  try {
    // Hash passwords and insert users
    for (const user of testUsers) {
      const saltRounds = 10;
      const hashedPassword = await bcrypt.hash(user.password, saltRounds);
      
      // Check if user already exists
      const existingUser = await new Promise((resolve, reject) => {
        db.get('SELECT id FROM users WHERE email = ?', [user.email], (err, row) => {
          if (err) reject(err);
          resolve(row);
        });
      });

      if (existingUser) {
        console.log(`User ${user.email} already exists, updating password...`);
        // Update existing user
        await new Promise((resolve, reject) => {
          db.run(
            'UPDATE users SET password_hash = ?, role = ? WHERE email = ?',
            [hashedPassword, user.role, user.email],
            (err) => {
              if (err) reject(err);
              resolve();
            }
          );
        });
      } else {
        // Insert new user
        await new Promise((resolve, reject) => {
          const [first_name, last_name] = user.fullname.split(' ');
          db.run(
            'INSERT INTO users (username, email, password_hash, role, first_name, last_name, address, phone) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            [
              user.email, // username
              user.email, // email
              hashedPassword,
              user.role,
              first_name || '',
              last_name || '',
              user.address,
              user.phone
            ],
            (err) => {
              if (err) reject(err);
              resolve();
            }
          );
        });
      }
      console.log(`User ${user.email} (${user.role}) created/updated successfully`);
    }
    
    console.log('\nTest users created/updated successfully!');
    console.log('You can now log in with the following credentials:');
    console.log('----------------------------------------------');
    testUsers.forEach(user => {
      console.log(`Email: ${user.email}`);
      console.log(`Password: ${user.password}`);
      console.log(`Role: ${user.role}`);
      console.log('----------------------------------------------');
    });
  } catch (error) {
    console.error('Error creating test users:', error);
  } finally {
    // Close the database connection
    db.close();
  }
}

// Run the function
createTestUsers();
