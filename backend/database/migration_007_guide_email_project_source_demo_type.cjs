// Migration 007 – Guide email, project source, demo type
const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function run() {
  const client = await pool.connect();
  try {
    await client.query(`
      ALTER TABLE academic_project
        ADD COLUMN IF NOT EXISTS guide_email     VARCHAR(200),
        ADD COLUMN IF NOT EXISTS project_source  VARCHAR(50)  DEFAULT 'Major Project',
        ADD COLUMN IF NOT EXISTS demo_type       VARCHAR(20);
    `);
    console.log('Migration 007: guide_email, project_source, demo_type applied successfully.');
  } finally {
    client.release();
    await pool.end();
  }
}

run().catch((err) => {
  console.error('Migration 007 failed:', err.message);
  process.exit(1);
});
