import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { query, getOne, getAll } from './db/database.js';
import { v4 as uuidv4 } from 'uuid';

const app = express();
const PORT = process.env.PORT || 3001;
const JWT_SECRET = process.env.JWT_SECRET || 'jira-kb-secret-change-in-production';

app.use(cors());
app.use(express.json({ limit: '10mb' }));

// ============ MIDDLEWARE ============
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

// Get user's role in a specific space
async function getSpaceRole(userId, spaceId) {
  // Owner has full access
  const space = await getOne('SELECT owner_id FROM spaces WHERE id = $1', [spaceId]);
  if (!space) return null;
  if (space.owner_id === userId) return 'admin';

  // Check space_members
  const member = await getOne(
    'SELECT role FROM space_members WHERE space_id = $1 AND user_id = $2',
    [spaceId, userId]
  );
  return member?.role || null;
}

// Check permission for a space action
async function requireSpaceAccess(userId, spaceId, requiredRoles = ['admin', 'editor', 'viewer']) {
  const role = await getSpaceRole(userId, spaceId);
  if (!role || !requiredRoles.includes(role)) {
    return false;
  }
  return true;
}

// Check if user can edit pages
async function canEdit(userId, spaceId) {
  return requireSpaceAccess(userId, spaceId, ['admin', 'editor']);
}

// Check if user is admin
async function isAdmin(userId, spaceId) {
  return requireSpaceAccess(userId, spaceId, ['admin']);
}

// ============ ADMIN MIDDLEWARE ============
async function requireAdmin(req, res, next) {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }
  next();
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

// ============ ADMIN: 用户列表（分页） ============
app.get('/api/admin/users', authenticate, requireAdmin, async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = Math.min(parseInt(req.query.limit) || 20, 100);
    const offset = (page - 1) * limit;
    const search = req.query.search || '';

    let whereClause = '';
    let params = [];
    if (search) {
      whereClause = 'WHERE username ILIKE $1 OR email ILIKE $1';
      params = ['%' + search + '%'];
    }

    const countRow = await getOne(
      'SELECT COUNT(*) as total FROM users ' + whereClause,
      params
    );
    const total = parseInt(countRow.total);

    const users = await getAll(
      'SELECT id, username, email, role, created_at FROM users ' + whereClause + ' ORDER BY created_at DESC LIMIT $2 OFFSET $3',
      [...params, String(limit), String(offset)]
    );

    res.json({ users, total, page, limit, pages: Math.ceil(total / limit) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============ ADMIN: 更新用户角色 ============
app.put('/api/admin/users/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    const { role } = req.body;
    if (!['admin', 'editor', 'viewer'].includes(role)) {
      return res.status(400).json({ error: 'Invalid role' });
    }
    if (req.params.id === req.user.id) {
      return res.status(400).json({ error: 'Cannot change own role' });
    }
    await query('UPDATE users SET role = $1 WHERE id = $2', [role, req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============ ADMIN: 重置用户密码 ============
app.put('/api/admin/users/:id/password', authenticate, requireAdmin, async (req, res) => {
  try {
    const { password } = req.body;
    if (!password || password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }
    const hash = await bcrypt.hash(password, 10);
    await query('UPDATE users SET password_hash = $1 WHERE id = $2', [hash, req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============ ADMIN: 删除用户 ============
app.delete('/api/admin/users/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    if (req.params.id === req.user.id) {
      return res.status(400).json({ error: 'Cannot delete yourself' });
    }
    await query('DELETE FROM space_members WHERE user_id = $1', [req.params.id]);
    await query('UPDATE pages SET created_by = $1 WHERE created_by = $2', [req.user.id, req.params.id]);
    await query('DELETE FROM users WHERE id = $1', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get all users (for mentioning/inviting)
app.get('/api/users', authenticate, async (req, res) => {
  try {
    const users = await getAll('SELECT id, username, email FROM users ORDER BY username', []);
    res.json(users);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============ SPACES ============
app.get('/api/spaces', authenticate, async (req, res) => {
  try {
    const spaces = await getAll(`
      SELECT s.*, u.username as owner_name,
        (SELECT COUNT(*) FROM pages WHERE space_id = s.id) as page_count,
        (SELECT role FROM space_members WHERE space_id = s.id AND user_id = $1) as my_role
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

  const hasAccess = await requireSpaceAccess(req.user.id, req.params.id);
  if (!hasAccess) return res.status(403).json({ error: 'Access denied' });

  const myRole = await getSpaceRole(req.user.id, req.params.id);
  res.json({ ...space, my_role: myRole });
});

app.put('/api/spaces/:id', authenticate, async (req, res) => {
  try {
    const { name, description, icon } = req.body;
    const space = await getOne('SELECT * FROM spaces WHERE id = $1', [req.params.id]);
    if (!space) return res.status(404).json({ error: 'Not found' });

    if (space.owner_id !== req.user.id) {
      return res.status(403).json({ error: 'Only owner can update space settings' });
    }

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

    if (space.owner_id !== req.user.id) {
      return res.status(403).json({ error: 'Only owner can delete space' });
    }

    await query('DELETE FROM spaces WHERE id = $1', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============ SPACE MEMBERS ============
app.get('/api/spaces/:spaceId/members', authenticate, async (req, res) => {
  try {
    const space = await getOne('SELECT owner_id FROM spaces WHERE id = $1', [req.params.spaceId]);
    if (!space) return res.status(404).json({ error: 'Space not found' });

    const hasAccess = await requireSpaceAccess(req.user.id, req.params.spaceId);
    if (!hasAccess) return res.status(403).json({ error: 'Access denied' });

    // Get owner
    const owner = await getOne('SELECT id, username, email FROM users WHERE id = $1', [space.owner_id]);

    // Get members
    const members = await getAll(`
      SELECT sm.*, u.username, u.email
      FROM space_members sm
      JOIN users u ON sm.user_id = u.id
      WHERE sm.space_id = $1
      ORDER BY sm.created_at
    `, [req.params.spaceId]);

    res.json({
      owner: { ...owner, role: 'admin' },
      members: members
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ========== INVITATIONS ==========

// 生成邀请链接（管理员）
app.post('/api/invites', authenticate, requireAdmin, async (req, res) => {
  try {
    const { spaceId, email, role = 'editor' } = req.body;
    if (!spaceId || !email) {
      return res.status(400).json({ error: 'spaceId and email are required' });
    }
    if (!['admin', 'editor', 'viewer'].includes(role)) {
      return res.status(400).json({ error: 'Invalid role' });
    }

    const space = await getOne('SELECT * FROM spaces WHERE id = $1', [spaceId]);
    if (!space) return res.status(404).json({ error: 'Space not found' });

    const existUser = await getOne('SELECT id FROM users WHERE email = $1', [email]);
    if (existUser) {
      const existMember = await getOne(
        'SELECT id FROM space_members WHERE space_id = $1 AND user_id = $2',
        [spaceId, existUser.id]
      );
      if (existMember) {
        return res.status(400).json({ error: '该用户已是空间成员' });
      }
    }

    const token = uuidv4().replace(/-/g, '').slice(0, 16);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    const id = uuidv4();

    await query(
      'INSERT INTO invitations (id, space_id, inviter_id, email, role, token, expires_at) VALUES ($1, $2, $3, $4, $5, $6, $7)',
      [id, spaceId, req.user.id, email, role, token, expiresAt]
    );

    const inviteUrl = 'http://localhost:5173/invite/' + token;
    res.json({ inviteUrl, email, role, spaceName: space.name, expiresAt, token });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 获取我的邀请列表
app.get('/api/invites', authenticate, requireAdmin, async (req, res) => {
  try {
    const invites = await getAll(
      'SELECT i.*, s.name as space_name, u.username as inviter_name FROM invitations i JOIN spaces s ON i.space_id = s.id JOIN users u ON i.inviter_id = u.id WHERE i.inviter_id = $1 ORDER BY i.created_at DESC',
      [req.user.id]
    );
    res.json(invites);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 验证邀请 token（公开）
app.get('/api/invites/:token/validate', async (req, res) => {
  try {
    const invite = await getOne(
      'SELECT i.*, s.name as space_name FROM invitations i JOIN spaces s ON i.space_id = s.id WHERE i.token = $1',
      [req.params.token]
    );
    if (!invite) return res.status(404).json({ error: '邀请不存在' });
    if (invite.used == 1) return res.status(400).json({ error: '邀请已被使用' });
    if (new Date(invite.expires_at) < new Date()) {
      return res.status(400).json({ error: '邀请已过期' });
    }
    const existUser = await getOne('SELECT id, username FROM users WHERE email = $1', [invite.email]);
    res.json({
      email: invite.email,
      role: invite.role,
      spaceName: invite.space_name,
      spaceId: invite.space_id,
      expiresAt: invite.expires_at,
      userExists: !!existUser,
      username: existUser?.username
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 接受邀请（注册+加入空间）
app.post('/api/invites/:token/accept', async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) return res.status(400).json({ error: 'username and password required' });

    const invite = await getOne('SELECT * FROM invitations WHERE token = $1', [req.params.token]);
    if (!invite) return res.status(404).json({ error: '邀请不存在' });
    if (invite.used == 1) return res.status(400).json({ error: '邀请已被使用' });
    if (new Date(invite.expires_at) < new Date()) return res.status(400).json({ error: '邀请已过期' });

    const existUser = await getOne('SELECT id FROM users WHERE email = $1', [invite.email]);
    if (existUser) return res.status(400).json({ error: '该邮箱已注册，请直接登录' });

    const userId = uuidv4();
    const hash = bcrypt.hashSync(password, 10);
    await query(
      'INSERT INTO users (id, username, email, password_hash, role) VALUES ($1, $2, $3, $4, $5)',
      [userId, username, invite.email, hash, 'editor']
    );

    await query(
      'INSERT INTO space_members (id, space_id, user_id, role) VALUES ($1, $2, $3, $4)',
      [uuidv4(), invite.space_id, userId, invite.role]
    );
    await query('UPDATE invitations SET used = 1 WHERE token = $1', [req.params.token]);

    const token = jwt.sign(
      { id: userId, username, email: invite.email, role: 'editor' },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({ token, user: { id: userId, username, email: invite.email, role: 'editor' } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/spaces/:spaceId/members', authenticate, async (req, res) => {
  try {
    const { email, role = 'editor' } = req.body;
    if (!email) return res.status(400).json({ error: 'Email required' });

    const space = await getOne('SELECT owner_id FROM spaces WHERE id = $1', [req.params.spaceId]);
    if (!space) return res.status(404).json({ error: 'Space not found' });

    // Only admin can invite
    const isAdminUser = await isAdmin(req.user.id, req.params.spaceId);
    if (!isAdminUser) return res.status(403).json({ error: 'Only admin can invite members' });

    // Can't invite yourself
    const invitee = await getOne('SELECT id, username, email FROM users WHERE email = $1', [email]);
    if (!invitee) return res.status(404).json({ error: 'User not found' });
    if (invitee.id === space.owner_id) return res.status(400).json({ error: 'Owner already has access' });

    // Check if already a member
    const existing = await getOne(
      'SELECT id FROM space_members WHERE space_id = $1 AND user_id = $2',
      [req.params.spaceId, invitee.id]
    );
    if (existing) return res.status(400).json({ error: 'User is already a member' });

    // Add member
    const result = await query(
      'INSERT INTO space_members (space_id, user_id, role) VALUES ($1, $2, $3) RETURNING *',
      [req.params.spaceId, invitee.id, role]
    );

    res.json({ ...result.rows[0], username: invitee.username, email: invitee.email });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/spaces/:spaceId/members/:userId', authenticate, async (req, res) => {
  try {
    const { role } = req.body;
    if (!['admin', 'editor', 'viewer'].includes(role)) {
      return res.status(400).json({ error: 'Invalid role' });
    }

    const space = await getOne('SELECT owner_id FROM spaces WHERE id = $1', [req.params.spaceId]);
    if (!space) return res.status(404).json({ error: 'Space not found' });

    // Only admin can change roles
    const isAdminUser = await isAdmin(req.user.id, req.params.spaceId);
    if (!isAdminUser) return res.status(403).json({ error: 'Only admin can change roles' });

    // Can't change owner's role
    if (req.params.userId === space.owner_id) {
      return res.status(400).json({ error: "Can't change owner's role" });
    }

    const result = await query(
      'UPDATE space_members SET role = $1 WHERE space_id = $2 AND user_id = $3 RETURNING *',
      [role, req.params.spaceId, req.params.userId]
    );
    if (!result.rows[0]) return res.status(404).json({ error: 'Member not found' });

    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/spaces/:spaceId/members/:userId', authenticate, async (req, res) => {
  try {
    const space = await getOne('SELECT owner_id FROM spaces WHERE id = $1', [req.params.spaceId]);
    if (!space) return res.status(404).json({ error: 'Space not found' });

    // Only admin or the member themselves can remove
    const isAdminUser = await isAdmin(req.user.id, req.params.spaceId);
    const isSelf = req.params.userId === req.user.id;
    if (!isAdminUser && !isSelf) {
      return res.status(403).json({ error: 'Permission denied' });
    }

    // Can't remove owner
    if (req.params.userId === space.owner_id) {
      return res.status(400).json({ error: "Can't remove owner" });
    }

    await query(
      'DELETE FROM space_members WHERE space_id = $1 AND user_id = $2',
      [req.params.spaceId, req.params.userId]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============ PAGES ============
app.get('/api/spaces/:spaceId/pages', authenticate, async (req, res) => {
  try {
    const hasAccess = await requireSpaceAccess(req.user.id, req.params.spaceId);
    if (!hasAccess) return res.status(403).json({ error: 'Access denied' });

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

    // Check permission
    const canCreate = await canEdit(req.user.id, req.params.spaceId);
    if (!canCreate) return res.status(403).json({ error: 'Only editors and admins can create pages' });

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
    SELECT p.*, u.username as author_name, s.name as space_name, s.owner_id
    FROM pages p
    LEFT JOIN users u ON p.created_by = u.id
    LEFT JOIN spaces s ON p.space_id = s.id
    WHERE p.id = $1
  `, [req.params.id]);
  if (!page) return res.status(404).json({ error: 'Not found' });

  const hasAccess = await requireSpaceAccess(req.user.id, page.space_id);
  if (!hasAccess) return res.status(403).json({ error: 'Access denied' });

  const myRole = await getSpaceRole(req.user.id, page.space_id);
  res.json({ ...page, my_role: myRole });
});

app.put('/api/pages/:id', authenticate, async (req, res) => {
  try {
    const { title, content, sort_order, parent_id } = req.body;
    const page = await getOne('SELECT * FROM pages WHERE id = $1', [req.params.id]);
    if (!page) return res.status(404).json({ error: 'Not found' });

    const canUpdate = await canEdit(req.user.id, page.space_id);
    if (!canUpdate) return res.status(403).json({ error: 'Only editors and admins can edit pages' });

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

    // Only admin or page creator can delete
    const isAdminUser = await isAdmin(req.user.id, page.space_id);
    const isCreator = page.created_by === req.user.id;
    if (!isAdminUser && !isCreator) {
      return res.status(403).json({ error: 'Permission denied' });
    }

    await query('DELETE FROM pages WHERE id = $1', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Version history
app.get('/api/pages/:id/versions', authenticate, async (req, res) => {
  try {
    const page = await getOne('SELECT space_id FROM pages WHERE id = $1', [req.params.id]);
    if (!page) return res.status(404).json({ error: 'Page not found' });

    const hasAccess = await requireSpaceAccess(req.user.id, page.space_id);
    if (!hasAccess) return res.status(403).json({ error: 'Access denied' });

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
    const page = await getOne('SELECT space_id FROM pages WHERE id = $1', [req.params.id]);
    if (!page) return res.status(404).json({ error: 'Page not found' });

    const canUpdate = await canEdit(req.user.id, page.space_id);
    if (!canUpdate) return res.status(403).json({ error: 'Permission denied' });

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
    // Search in spaces user has access to
    const results = await getAll(`
      SELECT p.*, s.name as space_name
      FROM pages p
      LEFT JOIN spaces s ON p.space_id = s.id
      WHERE (p.title ILIKE $1 OR p.content::text ILIKE $1)
      AND (
        s.owner_id = $2
        OR s.id IN (SELECT space_id FROM space_members WHERE user_id = $2)
        OR p.created_by = $2
      )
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
