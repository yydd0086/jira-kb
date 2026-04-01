import Database from 'better-sqlite3';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { mkdirSync } from 'fs';
import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import { schema } from './schema.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const dbPath = join(__dirname, '../../data/jira-kb.db');

// Ensure data directory exists
mkdirSync(join(__dirname, '../../data'), { recursive: true });

const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// Initialize tables
console.log('📦 Initializing database...');

for (const [table, sql] of Object.entries(schema)) {
  console.log(`  Creating table: ${table}`);
  db.exec(sql);
}

// Create default admin account (if not exists)
const adminExists = db.prepare('SELECT id FROM users WHERE role = ?').get('admin');
if (!adminExists) {
  const passwordHash = bcrypt.hashSync('admin123', 10);
  db.prepare(`
    INSERT INTO users (id, username, email, password_hash, role)
    VALUES (?, ?, ?, ?, ?)
  `).run(uuidv4(), 'admin', 'admin@jirakb.com', passwordHash, 'admin');
  console.log('  ✅ Default admin created: admin@jirakb.com / admin123');
}

console.log('✅ Database initialization complete!');
db.close();
