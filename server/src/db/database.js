import pg from 'pg';
const { Pool } = pg;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
});

export const query = (text, params) => pool.query(text, params);

export const getOne = async (text, params) => {
  const result = await pool.query(text, params);
  return result.rows[0] || null;
};

export const getAll = async (text, params) => {
  const result = await pool.query(text, params);
  return result.rows;
};

export const run = async (text, params) => {
  const result = await pool.query(text, params);
  return result;
};

export default pool;
