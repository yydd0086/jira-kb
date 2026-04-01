import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.join(__dirname, '..', '..', 'data', 'jira-kb.db');

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

console.log('[DB] SQLite database initialized at:', DB_PATH);

// ==================
// PostgreSQL → SQLite 适配
// ==================

// 移除 RETURNING 子句
function stripReturning(sql) {
  return sql.replace(/\s+RETURNING\s+\*(\s+AS\s+\w+)?/gi, '').replace(/\s+RETURNING\s+[,\w\s\*]+/gi, '');
}

// 将 $1, $2, ... → ?
function convertSQL(sql) {
  return sql.replace(/\$(\d+)/g, '?');
}

// 按顺序重排参数（处理 $N 不按顺序的情况）
function reorderParams(sql, params) {
  const paramOrder = [];
  // 用原始 SQL（含 $N）来提取顺序
  stripReturning(sql).replace(/\$(\d+)/g, (_, num) => {
    paramOrder.push(parseInt(num));
    return _;
  });
  if (paramOrder.length === 0) return params;
  return paramOrder.map(i => params[i - 1]);
}

// pg 兼容 query 接口（自动识别类型）
export function query(text, params = []) {
  const sql = stripReturning(convertSQL(text));
  const orderedParams = reorderParams(text, params);
  const stmt = db.prepare(sql);
  const cmd = sql.trim().toUpperCase().split(/\s+/)[0];
  try {
    if (cmd === 'SELECT') {
      const rows = stmt.all(...orderedParams);
      return { rows, rowCount: rows.length };
    } else {
      const result = stmt.run(...orderedParams);
      return { rowCount: result.changes };
    }
  } catch (err) {
    throw err;
  }
}

// pg 兼容 getOne（使用原始 SQL，保持 $N）
export function getOne(text, params = []) {
  const sql = stripReturning(convertSQL(text));
  const orderedParams = reorderParams(text, params);
  const stmt = db.prepare(sql);
  return stmt.get(...orderedParams) || null;
}

// pg 兼容 getAll
export function getAll(text, params = []) {
  const sql = stripReturning(convertSQL(text));
  const orderedParams = reorderParams(text, params);
  const stmt = db.prepare(sql);
  return stmt.all(...orderedParams);
}

// pg 兼容 run
export function run(text, params = []) {
  const sql = stripReturning(convertSQL(text));
  const orderedParams = reorderParams(text, params);
  const stmt = db.prepare(sql);
  const result = stmt.run(...orderedParams);
  return { rowCount: result.changes };
}

export default db;
