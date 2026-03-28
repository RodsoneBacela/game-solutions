#!/usr/bin/env node
require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const { Pool } = require('pg');
const fs       = require('fs');
const path     = require('path');
const bcrypt   = require('bcryptjs');

const pool = new Pool(
  process.env.DATABASE_URL
    ? { connectionString: process.env.DATABASE_URL }
    : { host: process.env.DB_HOST || 'localhost', port: parseInt(process.env.DB_PORT) || 5432, database: process.env.DB_NAME || 'game_solutions_db', user: process.env.DB_USER || 'postgres', password: process.env.DB_PASSWORD || '' }
);

async function main() {
  console.log('\n⚡  Game Solutions — Database Setup');
  console.log('━'.repeat(40));
  const client = await pool.connect();
  try {
    const schema = fs.readFileSync(path.join(__dirname, '../sql/schema.sql'), 'utf8');
    console.log('🔧  Running schema...');
    await client.query(schema);
    console.log('✅  Schema applied');

    const adminPass = await bcrypt.hash('admin123', 12);
    const userPass  = await bcrypt.hash('user123', 12);

    await client.query(`
      INSERT INTO users (username, password_hash, email, role) VALUES
        ('admin', $1, 'admin@gamesolutions.co.mz', 'admin'),
        ('operator', $2, 'operator@gamesolutions.co.mz', 'user')
      ON CONFLICT (username) DO NOTHING`, [adminPass, userPass]);

    console.log('✅  Default users created');
    console.log('\n  👤 Admin:    username=admin    password=admin123');
    console.log('  👤 Operator: username=operator password=user123');

    const tables = await client.query("SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename");
    console.log(`\n📋  Tables (${tables.rows.length}): ${tables.rows.map((r) => r.tablename).join(', ')}`);
    console.log('\n🎮  Ready! Run: npm start\n');
  } catch (err) {
    console.error('\n❌  Error:', err.message);
    if (err.code === '3D000') console.log(`\nCreate DB first:\n  psql -U postgres -c "CREATE DATABASE ${process.env.DB_NAME || 'game_solutions_db'}"`);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

main();
