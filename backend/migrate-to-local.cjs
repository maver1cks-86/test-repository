const { Pool } = require('pg');

const neonPool = new Pool({
  connectionString: 'postgresql://neondb_owner:npg_7Izx3MFDvmRE@ep-fragrant-fog-aidgs93n-pooler.c-4.us-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require',
  ssl: true,
});

const localPool = new Pool({
  host: 'localhost',
  user: 'postgres',
  password: 'postgres',
  database: 'academic_archive',
  port: 5432,
  ssl: false,
});

async function migrate() {
  try {
    console.log('Connecting to Neon database...');
    await neonPool.query('SELECT NOW()');
    console.log('✓ Connected to Neon');

    console.log('Connecting to local database...');
    await localPool.query('SELECT NOW()');
    console.log('✓ Connected to local database');

    console.log('\nFetching schema from Neon...');
    const schemaNeon = await neonPool.query(`
      SELECT table_name FROM information_schema.tables 
      WHERE table_schema = 'public'
    `);
    const tables = schemaNeon.rows.map(r => r.table_name);
    console.log(`Found ${tables.length} tables:`, tables);

    for (const table of tables) {
      try {
        console.log(`\nMigrating table: ${table}`);
        
        // Get all data from Neon
        const result = await neonPool.query(`SELECT * FROM "${table}"`);
        console.log(`  - Found ${result.rows.length} rows`);

        if (result.rows.length === 0) {
          console.log(`  - Table is empty, skipping...`);
          continue;
        }

        // Clear local table
        await localPool.query(`TRUNCATE TABLE "${table}" CASCADE`);
        console.log(`  - Truncated local table`);

        // Insert data into local database
        if (result.rows.length > 0) {
          const columns = Object.keys(result.rows[0]);
          const values = result.rows.map(row => 
            `(${columns.map(col => {
              const val = row[col];
              if (val === null) return 'NULL';
              if (typeof val === 'string') return `'${val.replace(/'/g, "''")}'`;
              if (typeof val === 'boolean') return val ? 'true' : 'false';
              if (typeof val === 'object') return `'${JSON.stringify(val).replace(/'/g, "''")}'`;
              return val;
            }).join(', ')})`
          ).join(',\n');

          const insertQuery = `INSERT INTO "${table}" (${columns.map(c => `"${c}"`).join(', ')}) VALUES\n${values}`;
          await localPool.query(insertQuery);
          console.log(`  - Inserted ${result.rows.length} rows`);
        }
      } catch (err) {
        console.error(`  ✗ Error migrating ${table}:`, err.message);
      }
    }

    console.log('\n✓ Migration completed successfully!');
  } catch (err) {
    console.error('✗ Migration error:', err.message);
  } finally {
    await neonPool.end();
    await localPool.end();
  }
}

migrate();
