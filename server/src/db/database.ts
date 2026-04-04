import Database, { Database as DatabaseType } from 'better-sqlite3';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const dbPath = join(__dirname, '../../data/kb-pang.db');

// Ensure data directory exists
import { mkdirSync } from 'fs';
mkdirSync(join(__dirname, '../../data'), { recursive: true });

const db: DatabaseType = new Database(dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// Database wrapper with typed methods
interface QueryResult {
  rows: any[];
}

interface SingleResult {
  rows: any[];
}

// Strip RETURNING clause for SQLite compatibility
function stripReturning(sql: string): string {
  return sql.replace(/\s+RETURNING\s+\*(\s+AS\s+\w+)?/gi, '').replace(/\s+RETURNING\s+[,\w\s\*]+/gi, '');
}

export function query(sql: string, params: any[] = []): QueryResult {
  const cmd = sql.trim().toUpperCase().split(/\s+/)[0];
  const sqlWithoutReturning = stripReturning(sql);

  if (cmd === 'SELECT') {
    const stmt = db.prepare(sqlWithoutReturning);
    const result = stmt.all(...params);
    return { rows: result };
  } else {
    const stmt = db.prepare(sqlWithoutReturning);
    stmt.run(...params);
    return { rows: [] };
  }
}

export function getOne(sql: string, params: any[] = []): any {
  const stmt = db.prepare(sql);
  return stmt.get(...params);
}

export function getAll(sql: string, params: any[] = []): any[] {
  const stmt = db.prepare(sql);
  return stmt.all(...params);
}

export function run(sql: string, params: any[] = []): { changes: number; lastInsertRowid: number } {
  const stmt = db.prepare(sql);
  const result = stmt.run(...params);
  return { changes: result.changes, lastInsertRowid: Number(result.lastInsertRowid) };
}

export function close(): void {
  db.close();
}

export default db;
