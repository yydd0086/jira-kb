import { v4 as uuidv4 } from 'uuid';
import { query, getOne, getAll } from '../db/database.js';
import { spaceService } from './spaceService.js';
import type { Page, PageVersion } from '../types/index.js';

// Page Service
export class PageService {
  async getBySpace(spaceId: string, userId: string): Promise<Page[]> {
    const hasAccess = await spaceService.requireSpaceAccess(userId, spaceId);
    if (!hasAccess) throw new Error('Access denied');

    return getAll(`
      SELECT p.*, u.username as author_name
      FROM pages p LEFT JOIN users u ON p.created_by = u.id
      WHERE p.space_id = ?
      ORDER BY p.sort_order, p.created_at
    `, [spaceId]);
  }

  async getById(pageId: string, userId: string): Promise<Page | null> {
    const page = getOne(`
      SELECT p.*, u.username as author_name, s.name as space_name, s.owner_id
      FROM pages p
      LEFT JOIN users u ON p.created_by = u.id
      LEFT JOIN spaces s ON p.space_id = s.id
      WHERE p.id = ?
    `, [pageId]);
    if (!page) return null;

    const hasAccess = await spaceService.requireSpaceAccess(userId, page.space_id);
    if (!hasAccess) return null;

    const myRole = await spaceService.getSpaceRole(userId, page.space_id);
    return { ...page, my_role: myRole };
  }

  async create(spaceId: string, userId: string, title: string = 'Untitled', parentId: string | null = null, content: string = '{"type":"doc","content":[{"type":"paragraph"}]}'): Promise<Page> {
    const canCreate = await spaceService.canEdit(userId, spaceId);
    if (!canCreate) throw new Error('Only editors and admins can create pages');

    const id = uuidv4();
    const slug = title.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');

    const result = query(`
      INSERT INTO pages (id, space_id, parent_id, title, content, slug, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING *
    `, [id, spaceId, parentId, title, JSON.stringify(content), slug, userId]);
    return result.rows[0];
  }

  async update(pageId: string, userId: string, updates: { title?: string; content?: string; sort_order?: number; parent_id?: string | null }): Promise<Page | null> {
    const page = getOne('SELECT * FROM pages WHERE id = $1', [pageId]);
    if (!page) return null;

    const canUpdate = await spaceService.canEdit(userId, page.space_id);
    if (!canUpdate) throw new Error('Only editors and admins can edit pages');

    // Save version snapshot
    query(
      'INSERT INTO page_versions (id, page_id, content, created_by) VALUES (?, ?, ?, ?)',
      [uuidv4(), pageId, JSON.stringify(page.content), userId]
    );

    const result = query(`
      UPDATE pages SET
        title = COALESCE(?, title),
        content = COALESCE(?, content),
        sort_order = COALESCE(?, sort_order),
        parent_id = ?,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ? RETURNING *
    `, [updates.title, updates.content ? JSON.stringify(updates.content) : null, updates.sort_order, updates.parent_id, pageId]);
    return result.rows[0];
  }

  async delete(pageId: string, userId: string): Promise<boolean> {
    const page = getOne('SELECT * FROM pages WHERE id = $1', [pageId]);
    if (!page) return false;

    const isAdminUser = await spaceService.isAdmin(userId, page.space_id);
    const isCreator = page.created_by === userId;
    if (!isAdminUser && !isCreator) {
      throw new Error('Permission denied');
    }

    query('DELETE FROM pages WHERE id = $1', [pageId]);
    return true;
  }

  // Version history
  async getVersions(pageId: string, userId: string): Promise<PageVersion[]> {
    const page = getOne('SELECT space_id FROM pages WHERE id = $1', [pageId]);
    if (!page) throw new Error('Page not found');

    const hasAccess = await spaceService.requireSpaceAccess(userId, page.space_id);
    if (!hasAccess) throw new Error('Access denied');

    return getAll(`
      SELECT pv.*, u.username as author_name
      FROM page_versions pv LEFT JOIN users u ON pv.created_by = u.id
      WHERE pv.page_id = ?
      ORDER BY pv.created_at DESC LIMIT 20
    `, [pageId]);
  }

  async restoreVersion(pageId: string, versionId: string, userId: string): Promise<boolean> {
    const page = getOne('SELECT space_id FROM pages WHERE id = $1', [pageId]);
    if (!page) throw new Error('Page not found');

    const canUpdate = await spaceService.canEdit(userId, page.space_id);
    if (!canUpdate) throw new Error('Permission denied');

    const version = getOne(
      'SELECT * FROM page_versions WHERE id = $1 AND page_id = $2',
      [versionId, pageId]
    );
    if (!version) throw new Error('Version not found');

    query('UPDATE pages SET content = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
      [version.content, pageId]);
    return true;
  }

  // Search
  async search(queryStr: string, userId: string): Promise<Page[]> {
    if (!queryStr.trim()) return [];

    return getAll(`
      SELECT p.*, s.name as space_name
      FROM pages p
      LEFT JOIN spaces s ON p.space_id = s.id
      WHERE (p.title LIKE ? OR p.content LIKE ?)
      AND (
        s.owner_id = ?
        OR s.id IN (SELECT space_id FROM space_members WHERE user_id = ?)
        OR p.created_by = ?
      )
      ORDER BY p.updated_at DESC LIMIT 50
    `, [`%${queryStr}%`, `%${queryStr}%`, userId, userId, userId]);
  }
}

export const pageService = new PageService();
