// Database setup script - run once to initialize cloud DB
import pg from 'pg';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import bcrypt from 'bcryptjs';

const { Client } = pg;
const __dirname = dirname(fileURLToPath(import.meta.url));

async function setup() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    console.error('❌ DATABASE_URL environment variable not set');
    console.log('Set it with: export DATABASE_URL="postgresql://user:pass@host:5432/dbname"');
    process.exit(1);
  }

  const client = new Client({
    connectionString,
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
  });

  try {
    await client.connect();
    console.log('✅ Connected to database');

    // Read and execute schema
    const schema = readFileSync(join(__dirname, 'schema.sql'), 'utf-8');
    await client.query(schema);
    console.log('✅ Schema created');

    // Create default admin if not exists
    const adminCheck = await client.query("SELECT id FROM users WHERE email = 'admin@jirakb.com'");
    if (adminCheck.rows.length === 0) {
      const passwordHash = bcrypt.hashSync('admin123!', 10);
      await client.query(
        "INSERT INTO users (id, username, email, password_hash, role) VALUES (gen_random_uuid(), 'admin', 'admin@jirakb.com', $1, 'admin')",
        [passwordHash]
      );
      console.log('✅ Default admin created: admin@jirakb.com / admin123!');
    } else {
      console.log('ℹ️  Admin user already exists');
    }

    console.log('\n🎉 Database setup complete!');
  } catch (err) {
    console.error('❌ Setup failed:', err.message);
    process.exit(1);
  } finally {
    await client.end();
  }
}

setup();
