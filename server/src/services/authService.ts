import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import { query, getOne, getAll } from '../db/database.js';
import type { User, UserPublic, JwtPayload, AuthResponse, PaginatedUsers } from '../types/index.js';

const JWT_SECRET = process.env.JWT_SECRET || 'jira-kb-secret-change-in-production';
const JWT_EXPIRES_IN = '7d';

// Validation helpers
function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isValidPassword(password: string): boolean {
  return password.length >= 6;
}

function isValidRole(role: string): role is 'admin' | 'editor' | 'viewer' {
  return ['admin', 'editor', 'viewer'].includes(role);
}

// Auth Service
export class AuthService {
  async register(username: string, email: string, password: string): Promise<AuthResponse> {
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
    const existing = getOne('SELECT id FROM users WHERE email = $1 OR username = $2', [email, username]);
    if (existing) {
      throw new Error('User already exists');
    }

    // Create user
    const passwordHash = bcrypt.hashSync(password, 10);
    const id = uuidv4();
    const result = query(
      'INSERT INTO users (id, username, email, password_hash, role) VALUES ($1, $2, $3, $4, $5)',
      [id, username, email, passwordHash, 'editor']
    );
    const user: User = result.rows[0] || { id, username, email, role: 'editor' };

    // Generate token
    const token = jwt.sign(
      { id: user.id, username: user.username, email: user.email },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES_IN }
    );

    return {
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role
      }
    };
  }

  async login(email: string, password: string): Promise<AuthResponse> {
    if (!email || !password) {
      throw new Error('Email and password required');
    }

    const user = getOne('SELECT * FROM users WHERE email = $1', [email]);
    if (!user || !bcrypt.compareSync(password, user.password_hash)) {
      throw new Error('Invalid credentials');
    }

    const token = jwt.sign(
      { id: user.id, username: user.username, email: user.email, role: user.role },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES_IN }
    );

    return {
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role
      }
    };
  }

  verifyToken(token: string): JwtPayload {
    return jwt.verify(token, JWT_SECRET) as JwtPayload;
  }

  async getMe(userId: string): Promise<UserPublic> {
    const user = getOne('SELECT id, username, email, role, created_at FROM users WHERE id = $1', [userId]);
    if (!user) {
      throw new Error('User not found');
    }
    return user;
  }

  async getAllUsers(search: string = ''): Promise<UserPublic[]> {
    if (search) {
      return getAll(
        'SELECT id, username, email FROM users WHERE username LIKE $1 OR email LIKE $1 ORDER BY username',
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
      whereClause = 'WHERE username LIKE $1 OR email LIKE $1';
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
    query('UPDATE users SET role = $1 WHERE id = $2', [role, userId]);
  }

  async resetPassword(userId: string, newPassword: string): Promise<void> {
    if (!isValidPassword(newPassword)) {
      throw new Error('Password must be at least 6 characters');
    }
    const hash = bcrypt.hash(newPassword, 10);
    query('UPDATE users SET password_hash = $1 WHERE id = $2', [hash, userId]);
  }

  async deleteUser(userId: string, currentUserId: string): Promise<void> {
    if (userId === currentUserId) {
      throw new Error('Cannot delete yourself');
    }
    query('DELETE FROM space_members WHERE user_id = $1', [userId]);
    query('UPDATE pages SET created_by = $1 WHERE created_by = $2', [currentUserId, userId]);
    query('DELETE FROM users WHERE id = $1', [userId]);
  }
}

export const authService = new AuthService();
