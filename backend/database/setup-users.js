/**
 * setup-users.js
 * Standalone script to upsert test users with bcrypt-hashed passwords.
 * Run this once against your Neon (or any PostgreSQL) database:
 *   node backend/database/setup-users.js
 *
 * This script only touches the `users` table – no other tables are required.
 */

const bcrypt = require('bcrypt');
const pool = require('../config/db');

const TEST_USERS = [
  { email: 'admin@vnrvjiet.ac.in', password: 'Admin@123', role: 'admin', name: 'Admin User' },
  { email: 'student@vnrvjiet.ac.in', password: 'Student@123', role: 'student', name: 'Student User' },
];

async function setupUsers() {
  console.log('Setting up test users with hashed passwords...\n');

  try {
    for (const user of TEST_USERS) {
      try {
        const hashedPassword = await bcrypt.hash(user.password, 10);

        // Try with name column, fall back if column doesn't exist yet
        try {
          await pool.query(
            `INSERT INTO users (email, password, role, name)
             VALUES ($1, $2, $3, $4)
             ON CONFLICT (email)
             DO UPDATE SET password = EXCLUDED.password, role = EXCLUDED.role, name = EXCLUDED.name`,
            [user.email, hashedPassword, user.role, user.name]
          );
        } catch (_) {
          await pool.query(
            `INSERT INTO users (email, password, role)
             VALUES ($1, $2, $3)
             ON CONFLICT (email)
             DO UPDATE SET password = EXCLUDED.password, role = EXCLUDED.role`,
            [user.email, hashedPassword, user.role]
          );
        }

        console.log(`✓ Upserted user: ${user.email} (role: ${user.role})`);
      } catch (userError) {
        console.error(`✗ Failed to upsert ${user.email}: ${userError.message}`);
        throw userError;
      }
    }

    console.log('\nTest credentials:');
    console.log('  Admin   → admin@vnrvjiet.ac.in  / Admin@123');
    console.log('  Student → student@vnrvjiet.ac.in / Student@123');
    console.log('\nDone.');
  } catch (error) {
    console.error('Error setting up users:', error.message);
    console.error('\nTroubleshooting tips:');
    console.error('  1. Verify DATABASE_URL is set correctly in backend/.env');
    console.error('  2. Confirm the `users` table exists with columns: id, email, password, role');
    console.error('  3. Check that your database is reachable from this host');
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

setupUsers();
