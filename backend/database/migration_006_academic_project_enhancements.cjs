// Migration 006 – Academic project enhancements
// Adds: personal_email, phone (per-student), runbook_type, willing_to_mentor, demo_file_url (project-level)
const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function run() {
  const client = await pool.connect();
  try {
    await client.query(`
      ALTER TABLE academic_project
        ADD COLUMN IF NOT EXISTS personal_email   VARCHAR(200),
        ADD COLUMN IF NOT EXISTS phone            VARCHAR(30),
        ADD COLUMN IF NOT EXISTS runbook_type     VARCHAR(20)  DEFAULT 'inline',
        ADD COLUMN IF NOT EXISTS willing_to_mentor BOOLEAN     DEFAULT false,
        ADD COLUMN IF NOT EXISTS demo_file_url    VARCHAR(500);
    `);
    console.log('Migration 006: academic project enhancements applied successfully.');
  } finally {
    client.release();
    await pool.end();
  }
}

run().catch((err) => {
  console.error('Migration 006 failed:', err.message);
  process.exit(1);
});
