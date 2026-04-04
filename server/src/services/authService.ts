import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import { query, getOne, getAll, run } from '../db/database';
import type { User, UserPublic, JwtPayload, AuthResponse, PaginatedUsers } from '../types/index.js';

const JWT_SECRET = process.env.JWT_SECRET || 'kb-pang-secret-change-in-production';
const JWT_EXPIRES_IN = '7d';

// Validation helpers
function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isValidPassword(password: string): boolean {
  return password.length >= 6;
}

function isValidRole(role: string): role is 'admin' | 'member' {
  return ['admin', 'editor', 'member'].includes(role);
}

// Auth Service
export class AuthService {
  async register(username: string, email: string, password: string, inviteCode?: string): Promise<AuthResponse> {
    // Validation
    if (!username || !email || !password) {
      throw new Error('All fields required');
    }
    if (!isValidEmail(email)) {
      throw new Error('Invalid email format');
    }
    if (!isValidPassword(password)) {
      throw new Error('Password must be at least 6 characters');
    }

    // Check existing user
    const existing = getOne('SELECT id FROM users WHERE email = ? OR username = ?', [email, username]);
    if (existing) {
      throw new Error('User already exists');
    }

    // Check if invite is required (only for spaces that require it, but open registration is allowed for now)
    // First registered user becomes admin automatically
    const userCount = getOne('SELECT COUNT(*) as cnt FROM users');
    const isFirstUser = !userCount || userCount.cnt === 0;
    const role: 'admin' | 'member' = isFirstUser ? 'admin' : 'member';

    // Create user
    const passwordHash = bcrypt.hashSync(password, 10);
    const id = uuidv4();
    run(
      'INSERT INTO users (id, username, email, password_hash, role, invite_code) VALUES (?, ?, ?, ?, ?, ?)',
      [id, username, email, passwordHash, role, inviteCode || null]
    );

    // Generate token
    const token = jwt.sign(
      { id, username, email, role },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES_IN }
    );

    return {
      token,
      user: {
        id,
        username,
        email,
        role
      }
    };
  }

  async login(email: string, password: string): Promise<AuthResponse> {
    if (!email || !password) {
      throw new Error('Email and password required');
    }

    const user = getOne(
      email.includes('@')
        ? 'SELECT * FROM users WHERE email = ?'
        : 'SELECT * FROM users WHERE username = ?',
      [email]
    );
    if (!user || !bcrypt.compareSync(password, user.password_hash)) {
      throw new Error('Invalid credentials');
    }

    const token = jwt.sign(
      { id: user.id, username: user.username, email: user.email, role: user.role, current_space_id: user.current_space_id },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES_IN }
    );

    return {
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
        current_space_id: user.current_space_id
      }
    };
  }

  verifyToken(token: string): JwtPayload {
    return jwt.verify(token, JWT_SECRET) as JwtPayload;
  }

  async getMe(userId: string): Promise<any> {
    const user = getOne('SELECT id, username, email, role, current_space_id, created_at FROM users WHERE id = ?', [userId]);
    if (!user) {
      throw new Error('User not found');
    }
    return user;
  }

  async getAllUsers(search: string = ''): Promise<UserPublic[]> {
    if (search) {
      return getAll(
        'SELECT id, username, email FROM users WHERE username LIKE ? OR email LIKE ? ORDER BY username',
        ['%' + search + '%']
      );
    }
    return getAll('SELECT id, username, email FROM users ORDER BY username', []);
  }

  async getUsersPaginated(page: number = 1, limit: number = 20, search: string = ''): Promise<PaginatedUsers> {
    limit = Math.min(limit, 100);
    const offset = (page - 1) * limit;

    let whereClause = '';
    let params: any[] = [];
    if (search) {
      whereClause = 'WHERE username LIKE ? OR email LIKE ?';
      params = ['%' + search + '%'];
    }

    const countRow = getOne(
      'SELECT COUNT(*) as total FROM users ' + whereClause,
      params
    );
    const total = parseInt(countRow.total);

    const users = getAll(
      'SELECT id, username, email, role, created_at FROM users ' + whereClause + ' ORDER BY created_at DESC LIMIT ' + limit + ' OFFSET ' + offset,
      params
    );

    return { users, total, page, limit, pages: Math.ceil(total / limit) };
  }

  async updateUserRole(userId: string, role: string, currentUserId: string): Promise<void> {
    if (!isValidRole(role)) {
      throw new Error('Invalid role');
    }
    if (userId === currentUserId) {
      throw new Error('Cannot change own role');
    }
    query('UPDATE users SET role = ? WHERE id = ?', [role, userId]);
  }

  async resetPassword(userId: string, newPassword: string): Promise<void> {
    if (!isValidPassword(newPassword)) {
      throw new Error('Password must be at least 6 characters');
    }
    const hash = bcrypt.hashSync(newPassword, 10);
    query('UPDATE users SET password_hash = ? WHERE id = ?', [hash, userId]);
  }

  async createUserByAdmin(username: string, email: string, password: string, role: string = 'member'): Promise<void> {
    if (!email || !username || !password) throw new Error('Missing fields');
    if (!isValidEmail(email)) throw new Error('Invalid email');
    if (!isValidPassword(password)) throw new Error('Password must be at least 6 characters');
    if (!isValidRole(role)) throw new Error('Invalid role');
    const existing = getOne('SELECT id FROM users WHERE email = ? OR username = ?', [email, username]);
    if (existing) throw new Error('用户名或邮箱已存在');
    const id = uuidv4();
    const hash = bcrypt.hashSync(password, 10);
    run(
      'INSERT INTO users (id, username, email, password_hash, role) VALUES (?, ?, ?, ?, ?)',
      [id, username, email, hash, role]
    );
  }

  async deleteUser(userId: string, currentUserId: string): Promise<void> {
    if (userId === currentUserId) {
      throw new Error('Cannot delete yourself');
    }
    query('DELETE FROM space_members WHERE user_id = ?', [userId]);
    query('UPDATE pages SET created_by = ? WHERE created_by = ?', [currentUserId, userId]);
    query('DELETE FROM users WHERE id = ?', [userId]);
  }

  async setCurrentSpace(userId: string, spaceId: string): Promise<void> {
    // Validate user has access to this space
    const space = getOne('SELECT id FROM spaces WHERE id = ?', [spaceId]);
    if (!space) {
      throw new Error('Space not found');
    }

    const spaceRole = await this.getSpaceRoleForUser(userId, spaceId);
    if (!spaceRole) {
      throw new Error('You do not have access to this space');
    }

    query('UPDATE users SET current_space_id = ? WHERE id = ?', [spaceId, userId]);
  }

  async getSpaceRoleForUser(userId: string, spaceId: string): Promise<string | null> {
    const space = getOne('SELECT owner_id FROM spaces WHERE id = ?', [spaceId]);
    if (!space) return null;
    if (space.owner_id === userId) return 'admin';

    const member = getOne(
      'SELECT role FROM space_members WHERE space_id = ? AND user_id = ?',
      [spaceId, userId]
    );
    return member?.role || null;
  }
}

export const authService = new AuthService();
