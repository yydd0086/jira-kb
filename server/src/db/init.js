import Database from 'better-sqlite3';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { readFileSync } from 'fs';
import { schema } from './schema.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const dbPath = join(__dirname, '../../data/jira-kb.db');

// 确保 data 目录存在
import { mkdirSync } from 'fs';
mkdirSync(join(__dirname, '../../data'), { recursive: true });

const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// 初始化表
console.log('📦 初始化数据库...');

for (const [table, sql] of Object.entries(schema)) {
  console.log(`  创建表: ${table}`);
  db.exec(sql);
}

// 创建默认管理员账户（如果不存在）
import bcrypt from 'bcryptjs';

const adminExists = db.prepare('SELECT id FROM users WHERE role = ?').get('admin');
if (!adminExists) {
  const passwordHash = bcrypt.hashSync('admin123!', 10);
  const { v4: uuidv4 } = await import('uuid');
  db.prepare(`
    INSERT INTO users (id, username, email, password_hash, role)
    VALUES (?, ?, ?, ?, ?)
  `).run(uuidv4(), 'admin', 'admin@jirakb.com', passwordHash, 'admin');
  console.log('  ✅ 默认管理员已创建: admin@jirakb.com / admin123!');
}

console.log('✅ 数据库初始化完成！');
db.close();
