import { v4 as uuidv4 } from 'uuid';
import { query, getOne, getAll } from '../db/database.js';
import type { Space, SpaceMember, SpaceMembersResponse, UserPublic } from '../types/index.js';

// Permission check helpers
async function getSpaceRole(userId: string, spaceId: string): Promise<string | null> {
  const space = getOne('SELECT owner_id FROM spaces WHERE id = $1', [spaceId]);
  if (!space) return null;
  if (space.owner_id === userId) return 'admin';

  const member = getOne(
    'SELECT role FROM space_members WHERE space_id = $1 AND user_id = $2',
    [spaceId, userId]
  );
  return member?.role || null;
}

async function requireSpaceAccess(userId: string, spaceId: string, requiredRoles: string[] = ['admin', 'editor', 'viewer']): Promise<boolean> {
  const role = await getSpaceRole(userId, spaceId);
  return !!role && requiredRoles.includes(role);
}

async function canEdit(userId: string, spaceId: string): Promise<boolean> {
  return requireSpaceAccess(userId, spaceId, ['admin', 'editor']);
}

async function isAdmin(userId: string, spaceId: string): Promise<boolean> {
  return requireSpaceAccess(userId, spaceId, ['admin']);
}

// Space Service
export class SpaceService {
  async getAll(userId: string): Promise<Space[]> {
    return getAll(`
      SELECT s.*, u.username as owner_name,
        (SELECT COUNT(*) FROM pages WHERE space_id = s.id) as page_count,
        (SELECT role FROM space_members WHERE space_id = s.id AND user_id = ?) as my_role
      FROM spaces s
      LEFT JOIN users u ON s.owner_id = u.id
      WHERE s.owner_id = ? OR s.id IN (SELECT space_id FROM space_members WHERE user_id = ?)
      ORDER BY s.created_at DESC
    `, [userId, userId, userId]);
  }

  async getById(spaceId: string, userId: string): Promise<Space | null> {
    const space = getOne(`
      SELECT s.*, u.username as owner_name
      FROM spaces s LEFT JOIN users u ON s.owner_id = u.id
      WHERE s.id = ?
    `, [spaceId]);
    if (!space) return null;

    const hasAccess = await requireSpaceAccess(userId, spaceId);
    if (!hasAccess) return null;

    const myRole = await getSpaceRole(userId, spaceId);
    return { ...space, my_role: myRole };
  }

  async create(name: string, userId: string, description: string = '', icon: string = '📁'): Promise<Space> {
    const id = uuidv4();
    const result = query(
      'INSERT INTO spaces (id, name, description, icon, owner_id) VALUES ($1, $2, $3, $4, $5) RETURNING *',
      [id, name, description, icon, userId]
    );
    return result.rows[0];
  }

  async update(spaceId: string, userId: string, updates: { name?: string; description?: string; icon?: string }): Promise<Space | null> {
    const space = getOne('SELECT * FROM spaces WHERE id = $1', [spaceId]);
    if (!space) return null;

    if (space.owner_id !== userId) {
      throw new Error('Only owner can update space settings');
    }

    const result = query(`
      UPDATE spaces SET
        name = COALESCE(?, name),
        description = COALESCE(?, description),
        icon = COALESCE(?, icon),
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ? RETURNING *
    `, [updates.name, updates.description, updates.icon, spaceId]);
    return result.rows[0];
  }

  async delete(spaceId: string, userId: string): Promise<boolean> {
    const space = getOne('SELECT * FROM spaces WHERE id = $1', [spaceId]);
    if (!space) return false;

    if (space.owner_id !== userId) {
      throw new Error('Only owner can delete space');
    }

    query('DELETE FROM spaces WHERE id = $1', [spaceId]);
    return true;
  }

  // Space Members
  async getMembers(spaceId: string, userId: string): Promise<SpaceMembersResponse | null> {
    const space = getOne('SELECT owner_id FROM spaces WHERE id = $1', [spaceId]);
    if (!space) return null;

    const hasAccess = await requireSpaceAccess(userId, spaceId);
    if (!hasAccess) return null;

    const owner = getOne('SELECT id, username, email FROM users WHERE id = $1', [space.owner_id]);
    const members = getAll(`
      SELECT sm.*, u.username, u.email
      FROM space_members sm
      JOIN users u ON sm.user_id = u.id
      WHERE sm.space_id = ?
      ORDER BY sm.created_at
    `, [spaceId]);

    return {
      owner: { ...owner, role: 'admin' },
      members: members
    };
  }

  async addMember(spaceId: string, currentUserId: string, email: string, role: string = 'editor'): Promise<SpaceMember | null> {
    const space = getOne('SELECT owner_id FROM spaces WHERE id = $1', [spaceId]);
    if (!space) return null;

    const isAdminUser = await isAdmin(currentUserId, spaceId);
    if (!isAdminUser) {
      throw new Error('Only admin can invite members');
    }

    const invitee = getOne('SELECT id, username, email FROM users WHERE email = ?', [email]);
    if (!invitee) {
      throw new Error('User not found');
    }
    if (invitee.id === space.owner_id) {
      throw new Error('Owner already has access');
    }

    const existing = getOne(
      'SELECT id FROM space_members WHERE space_id = ? AND user_id = ?',
      [spaceId, invitee.id]
    );
    if (existing) {
      throw new Error('User is already a member');
    }

    const id = uuidv4();
    const result = query(
      'INSERT INTO space_members (id, space_id, user_id, role) VALUES (?, ?, ?, ?) RETURNING *',
      [id, spaceId, invitee.id, role]
    );
    return { ...result.rows[0], username: invitee.username, email: invitee.email };
  }

  async updateMemberRole(spaceId: string, currentUserId: string, memberUserId: string, role: string): Promise<boolean> {
    if (!['admin', 'editor', 'viewer'].includes(role)) {
      throw new Error('Invalid role');
    }

    const space = getOne('SELECT owner_id FROM spaces WHERE id = $1', [spaceId]);
    if (!space) return false;

    const isAdminUser = await isAdmin(currentUserId, spaceId);
    if (!isAdminUser) {
      throw new Error('Only admin can change roles');
    }

    if (memberUserId === space.owner_id) {
      throw new Error("Can't change owner's role");
    }

    const result = query(
      'UPDATE space_members SET role = ? WHERE space_id = ? AND user_id = ? RETURNING *',
      [role, spaceId, memberUserId]
    );
    return !!result.rows[0];
  }

  async removeMember(spaceId: string, currentUserId: string, memberUserId: string): Promise<boolean> {
    const space = getOne('SELECT owner_id FROM spaces WHERE id = $1', [spaceId]);
    if (!space) return false;

    const isAdminUser = await isAdmin(currentUserId, spaceId);
    const isSelf = memberUserId === currentUserId;
    if (!isAdminUser && !isSelf) {
      throw new Error('Permission denied');
    }

    if (memberUserId === space.owner_id) {
      throw new Error("Can't remove owner");
    }

    query(
      'DELETE FROM space_members WHERE space_id = ? AND user_id = ?',
      [spaceId, memberUserId]
    );
    return true;
  }

  // Permission helpers
  getSpaceRole = getSpaceRole;
  requireSpaceAccess = requireSpaceAccess;
  canEdit = canEdit;
  isAdmin = isAdmin;
}

export const spaceService = new SpaceService();
