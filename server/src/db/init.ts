import Database from 'better-sqlite3';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { mkdirSync } from 'fs';
import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import { schema, ftsSchema } from './schema.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const dbPath = join(__dirname, '../../data/kb-pang.db');

// Ensure data directory exists
mkdirSync(join(__dirname, '../../data'), { recursive: true });

const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// Initialize tables
console.log('📦 Initializing database...');

// Run migrations for existing databases
try {
  const tableInfo = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='pages'").get() as any;
  if (tableInfo) {
    const cols = db.prepare("PRAGMA table_info(pages)").all() as any[];
    const hasVisibility = cols.some((c: any) => c.name === 'visibility');
    if (!hasVisibility) {
      console.log('  Migrating: adding visibility column to pages...');
      db.exec("ALTER TABLE pages ADD COLUMN visibility TEXT DEFAULT 'team' CHECK(visibility IN ('private', 'team', 'public'))");
    }
  }
} catch (e: any) {
  console.log(`  Migration note: ${e.message}`);
}

// Migration: add current_space_id if not exists (multi-tenancy)
try {
  const userCols = db.prepare("PRAGMA table_info(users)").all() as any[];
  const hasCurrentSpace = userCols.some((c: any) => c.name === 'current_space_id');
  if (!hasCurrentSpace) {
    console.log('  Migrating: adding current_space_id column to users...');
    db.exec("ALTER TABLE users ADD COLUMN current_space_id TEXT");
    // Auto-assign single-space users
    const singleSpaceUsers = db.prepare(`
      SELECT user_id, space_id FROM space_members
      GROUP BY user_id HAVING COUNT(*) = 1
    `).all() as any[];
    for (const row of singleSpaceUsers) {
      db.prepare('UPDATE users SET current_space_id = ? WHERE id = ?').run(row.space_id, row.user_id);
    }
    if (singleSpaceUsers.length > 0) {
      console.log(`  Auto-assigned current_space_id for ${singleSpaceUsers.length} users with single space`);
    }
  }
} catch (e: any) {
  console.log(`  Migration note: ${e.message}`);
}

for (const [table, sql] of Object.entries(schema)) {
  console.log(`  Creating table: ${table}`);
  db.exec(sql);
}

// Initialize FTS tables
for (const [table, sql] of Object.entries(ftsSchema)) {
  console.log(`  Creating FTS table: ${table}`);
  try {
    db.exec(sql);
  } catch (e: any) {
    if (!e.message.includes('already exists')) console.log(`  Note: ${e.message}`);
  }
}

// Populate FTS table from existing pages (skip duplicates)
console.log('  Syncing FTS index...');
try {
  const existingFtsPages = db.prepare('SELECT page_id FROM pages_fts').all().map((r: any) => r.page_id);
  const pagesToIndex = db.prepare(`
    SELECT p.id, p.title, p.content, COALESCE(s.name, '') as space_name
    FROM pages p
    LEFT JOIN spaces s ON p.space_id = s.id
  `).all();
  
  const insertStmt = db.prepare('INSERT OR IGNORE INTO pages_fts(page_id, title, content, space_name) VALUES (?, ?, ?, ?)');
  const insertMany = db.transaction((pages: any[]) => {
    for (const p of pages) {
      insertStmt.run(p.id, p.title, p.content, p.space_name);
    }
  });
  insertMany(pagesToIndex);
  console.log(`  Indexed ${pagesToIndex.length} pages`);
} catch (e: any) {
  console.log(`  FTS sync note: ${e.message}`);
}

// Create default admin account (if not exists)
const adminExists = db.prepare("SELECT id FROM users WHERE role = 'admin'").get();
if (!adminExists) {
  const passwordHash = bcrypt.hashSync('admin123!', 10);
  db.prepare(`
    INSERT INTO users (id, username, email, password_hash, role)
    VALUES (?, ?, ?, ?, ?)
  `).run(uuidv4(), 'admin', 'admin@KBPang.com', passwordHash, 'admin');
  console.log('  ✅ Default admin created: admin@KBPang.com / admin123!');
}

console.log('✅ Database initialization complete!');
db.close();
