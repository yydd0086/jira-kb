import { v4 as uuidv4 } from 'uuid';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { query, getOne, getAll, run } from '../db/database';

function generateInviteCode(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let code = '';
  for (let i = 0; i < 8; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

export interface InviteCode {
  id: string;
  code: string;
  space_id: string | null;
  created_by: string;
  email: string | null;
  role: string;
  expires_at: string;
  used: number;
  created_at: string;
}

export class InviteService {
  // Generate a new invite code
  async createInvite(options: {
    createdBy: string;
    spaceId?: string;
    email?: string;
    role?: string;
    expiresInDays?: number;
  }): Promise<InviteCode> {
    const id = uuidv4();
    const code = generateInviteCode();
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + (options.expiresInDays || 7));

    run(
      `INSERT INTO invite_codes (id, code, space_id, created_by, email, role, expires_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [id, code, options.spaceId || null, options.createdBy, options.email || null, options.role || 'member', expiresAt.toISOString()]
    );

    return getOne('SELECT * FROM invite_codes WHERE id = ?', [id]);
  }

  // Validate an invite code
  async validateInvite(code: string): Promise<{ valid: boolean; invite?: InviteCode; error?: string }> {
    const invite = getOne('SELECT * FROM invite_codes WHERE code = ?', [code]) as InviteCode | undefined;
    
    if (!invite) {
      return { valid: false, error: '邀请码不存在' };
    }
    if (invite.used) {
      return { valid: false, error: '邀请码已被使用' };
    }
    if (new Date(invite.expires_at) < new Date()) {
      return { valid: false, error: '邀请码已过期' };
    }
    return { valid: true, invite };
  }

  // Accept an invite (register user + mark code used)
  async acceptInvite(code: string, username: string, email: string, password: string): Promise<{ user: any; token: string }> {
    const { valid, invite, error } = await this.validateInvite(code);
    if (!valid || !invite) {
      throw new Error(error || '邀请无效');
    }

    // Check if user already exists
    const existing = getOne('SELECT id FROM users WHERE email = ? OR username = ?', [email, username]);
    if (existing) {
      throw new Error('用户已存在');
    }

    const passwordHash = bcrypt.hashSync(password, 10);
    
    const userId = uuidv4();
    const JWT_SECRET = process.env.JWT_SECRET || 'kb-pang-secret-change-in-production';

    // First registered user becomes admin automatically
    const userCount = getOne('SELECT COUNT(*) as cnt FROM users');
    const isFirstUser = userCount && userCount.cnt === 0;
    const role = isFirstUser ? 'admin' : (invite.role || 'member');

    run(
      'INSERT INTO users (id, username, email, password_hash, role, invite_code) VALUES (?, ?, ?, ?, ?, ?)',
      [userId, username, email, passwordHash, role, code]
    );

    // Mark invite as used
    run('UPDATE invite_codes SET used = 1 WHERE id = ?', [invite.id]);

    // Add user to space if space_id is set (multi-tenancy)
    if (invite.space_id) {
      const memberId = uuidv4();
      const spaceRole = invite.role === 'admin' ? 'admin' : invite.role === 'member' ? 'editor' : 'viewer';
      try {
        run(
          'INSERT OR IGNORE INTO space_members (id, space_id, user_id, role) VALUES (?, ?, ?, ?)',
          [memberId, invite.space_id, userId, spaceRole]
        );
        // Set the invited space as user's current space
        run('UPDATE users SET current_space_id = ? WHERE id = ?', [invite.space_id, userId]);
      } catch (e) {
        // Space membership insert may fail silently
      }
    }

    const token = jwt.sign(
      { id: userId, username, email, role },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    const user = getOne('SELECT id, username, email, role FROM users WHERE id = ?', [userId]);
    return { user, token };
  }

  // List invite codes (admin)
  async listInvites(creatorId?: string): Promise<InviteCode[]> {
    if (creatorId) {
      return getAll('SELECT * FROM invite_codes WHERE created_by = ? ORDER BY created_at DESC', [creatorId]);
    }
    return getAll('SELECT * FROM invite_codes ORDER BY created_at DESC');
  }

  // Delete an invite code
  async deleteInvite(id: string, currentUserId: string): Promise<void> {
    const invite = getOne('SELECT * FROM invite_codes WHERE id = ?', [id]);
    if (!invite) throw new Error('邀请码不存在');
    if (invite.created_by !== currentUserId) {
      const user = getOne('SELECT role FROM users WHERE id = ?', [currentUserId]);
      if (user?.role !== 'admin') throw new Error('无权限删除此邀请码');
    }
    run('DELETE FROM invite_codes WHERE id = ?', [id]);
  }
}

export const inviteService = new InviteService();
