import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { query, getOne, getAll } from './db/database.js';

const app = express();
const PORT = process.env.PORT || 3001;
const JWT_SECRET = process.env.JWT_SECRET || 'jira-kb-secret-change-in-production';

// Middleware
app.use(cors());
app.use(express.json({ limit: '10mb' }));

// Auth middleware
function authenticate(req, res, next) {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  try {
    const token = auth.split(' ')[1];
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid token' });
  }
}

// ============ AUTH ============
app.post('/api/auth/register', async (req, res) => {
  try {
    const { username, email, password } = req.body;
    if (!username || !email || !password) {
      return res.status(400).json({ error: 'All fields required' });
    }

    const existing = await getOne('SELECT id FROM users WHERE email = $1 OR username = $2', [email, username]);
    if (existing) {
      return res.status(400).json({ error: 'User already exists' });
    }

    const passwordHash = bcrypt.hashSync(password, 10);
    const result = await query(
      'INSERT INTO users (username, email, password_hash) VALUES ($1, $2, $3) RETURNING id, username, email',
      [username, email, passwordHash]
    );
    const user = result.rows[0];

    const token = jwt.sign(
      { id: user.id, username: user.username, email: user.email },
      JWT_SECRET,
      { expiresIn: '7d' }
    );
    res.json({ token, user: { id: user.id, username: user.username, email: user.email } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await getOne('SELECT * FROM users WHERE email = $1', [email]);
    if (!user || !bcrypt.compareSync(password, user.password_hash)) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = jwt.sign(
      { id: user.id, username: user.username, email: user.email, role: user.role },
      JWT_SECRET,
      { expiresIn: '7d' }
    );
    res.json({ token, user: { id: user.id, username: user.username, email: user.email, role: user.role } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/auth/me', authenticate, async (req, res) => {
  const user = await getOne('SELECT id, username, email, role FROM users WHERE id = $1', [req.user.id]);
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json(user);
});

// ============ SPACES ============
app.get('/api/spaces', authenticate, async (req, res) => {
  try {
    const spaces = await getAll(`
      SELECT s.*, u.username as owner_name,
        (SELECT COUNT(*) FROM pages WHERE space_id = s.id) as page_count
      FROM spaces s
      LEFT JOIN users u ON s.owner_id = u.id
      WHERE s.owner_id = $1 OR s.id IN (SELECT space_id FROM space_members WHERE user_id = $1)
      ORDER BY s.created_at DESC
    `, [req.user.id]);
    res.json(spaces);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/spaces', authenticate, async (req, res) => {
  try {
    const { name, description = '', icon = '📁' } = req.body;
    if (!name) return res.status(400).json({ error: 'Name required' });

    const result = await query(
      'INSERT INTO spaces (name, description, icon, owner_id) VALUES ($1, $2, $3, $4) RETURNING *',
      [name, description, icon, req.user.id]
    );
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/spaces/:id', authenticate, async (req, res) => {
  const space = await getOne(`
    SELECT s.*, u.username as owner_name
    FROM spaces s LEFT JOIN users u ON s.owner_id = u.id
    WHERE s.id = $1
  `, [req.params.id]);
  if (!space) return res.status(404).json({ error: 'Not found' });
  res.json(space);
});

app.put('/api/spaces/:id', authenticate, async (req, res) => {
  try {
    const { name, description, icon } = req.body;
    const space = await getOne('SELECT * FROM spaces WHERE id = $1', [req.params.id]);
    if (!space) return res.status(404).json({ error: 'Not found' });
    if (space.owner_id !== req.user.id) return res.status(403).json({ error: 'Forbidden' });

    const result = await query(`
      UPDATE spaces SET
        name = COALESCE($1, name),
        description = COALESCE($2, description),
        icon = COALESCE($3, icon),
        updated_at = CURRENT_TIMESTAMP
      WHERE id = $4 RETURNING *
    `, [name, description, icon, req.params.id]);
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/spaces/:id', authenticate, async (req, res) => {
  try {
    const space = await getOne('SELECT * FROM spaces WHERE id = $1', [req.params.id]);
    if (!space) return res.status(404).json({ error: 'Not found' });
    if (space.owner_id !== req.user.id) return res.status(403).json({ error: 'Forbidden' });

    await query('DELETE FROM spaces WHERE id = $1', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============ PAGES ============
app.get('/api/spaces/:spaceId/pages', authenticate, async (req, res) => {
  try {
    const pages = await getAll(`
      SELECT p.*, u.username as author_name
      FROM pages p LEFT JOIN users u ON p.created_by = u.id
      WHERE p.space_id = $1
      ORDER BY p.sort_order, p.created_at
    `, [req.params.spaceId]);
    res.json(pages);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/spaces/:spaceId/pages', authenticate, async (req, res) => {
  try {
    const { title = 'Untitled', parent_id = null, content = '{"type":"doc","content":[{"type":"paragraph"}]}' } = req.body;
    const slug = title.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');

    const result = await query(`
      INSERT INTO pages (space_id, parent_id, title, content, slug, created_by)
      VALUES ($1, $2, $3, $4, $5, $6) RETURNING *
    `, [req.params.spaceId, parent_id, title, JSON.stringify(content), slug, req.user.id]);
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/pages/:id', authenticate, async (req, res) => {
  const page = await getOne(`
    SELECT p.*, u.username as author_name, s.name as space_name
    FROM pages p
    LEFT JOIN users u ON p.created_by = u.id
    LEFT JOIN spaces s ON p.space_id = s.id
    WHERE p.id = $1
  `, [req.params.id]);
  if (!page) return res.status(404).json({ error: 'Not found' });
  res.json(page);
});

app.put('/api/pages/:id', authenticate, async (req, res) => {
  try {
    const { title, content, sort_order, parent_id } = req.body;
    const page = await getOne('SELECT * FROM pages WHERE id = $1', [req.params.id]);
    if (!page) return res.status(404).json({ error: 'Not found' });

    // Save version snapshot
    await query(
      'INSERT INTO page_versions (page_id, content, created_by) VALUES ($1, $2, $3)',
      [req.params.id, JSON.stringify(page.content), req.user.id]
    );

    const result = await query(`
      UPDATE pages SET
        title = COALESCE($1, title),
        content = COALESCE($2, content),
        sort_order = COALESCE($3, sort_order),
        parent_id = $4,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = $5 RETURNING *
    `, [title, content ? JSON.stringify(content) : null, sort_order, parent_id, req.params.id]);
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/pages/:id', authenticate, async (req, res) => {
  try {
    const page = await getOne('SELECT * FROM pages WHERE id = $1', [req.params.id]);
    if (!page) return res.status(404).json({ error: 'Not found' });
    await query('DELETE FROM pages WHERE id = $1', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Version history
app.get('/api/pages/:id/versions', authenticate, async (req, res) => {
  try {
    const versions = await getAll(`
      SELECT pv.*, u.username as author_name
      FROM page_versions pv LEFT JOIN users u ON pv.created_by = u.id
      WHERE pv.page_id = $1
      ORDER BY pv.created_at DESC LIMIT 20
    `, [req.params.id]);
    res.json(versions);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/pages/:id/versions/:versionId/restore', authenticate, async (req, res) => {
  try {
    const version = await getOne(
      'SELECT * FROM page_versions WHERE id = $1 AND page_id = $2',
      [req.params.versionId, req.params.id]
    );
    if (!version) return res.status(404).json({ error: 'Version not found' });

    await query('UPDATE pages SET content = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
      [version.content, req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============ SEARCH ============
app.get('/api/search', authenticate, async (req, res) => {
  const { q } = req.query;
  if (!q) return res.json([]);

  try {
    const results = await getAll(`
      SELECT p.*, s.name as space_name
      FROM pages p
      LEFT JOIN spaces s ON p.space_id = s.id
      WHERE (p.title ILIKE $1 OR p.content::text ILIKE $1)
      AND (p.space_id IN (SELECT space_id FROM space_members WHERE user_id = $2) OR p.created_by = $2)
      ORDER BY p.updated_at DESC LIMIT 50
    `, [`%${q}%`, req.user.id]);
    res.json(results);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============ HEALTH ============
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.listen(PORT, () => {
  console.log(`🚀 Jira KB API running on port ${PORT}`);
});
