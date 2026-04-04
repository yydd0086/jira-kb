import { v4 as uuidv4 } from 'uuid';
import { query, getOne, getAll, run } from '../db/database';
import { spaceService } from './spaceService.js';
import { auditService } from './auditService.js';
import type { Page, PageVersion, Visibility } from '../types/index.js';

// Page Service
export class PageService {
  async getBySpace(spaceId: string, userId: string): Promise<Page[]> {
    const hasAccess = await spaceService.requireSpaceAccess(userId, spaceId);
    if (!hasAccess) throw new Error('Access denied');

    return getAll(`
      SELECT p.*, u.username as author_name
      FROM pages p LEFT JOIN users u ON p.created_by = u.id
      WHERE p.space_id = ?
      AND (
        p.visibility = 'public'
        OR p.visibility = 'team'
        OR p.created_by = ?
      )
      ORDER BY p.sort_order, p.created_at
    `, [spaceId, userId]);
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

    // Visibility check
    if (page.visibility === 'private' && page.created_by !== userId) {
      return null;
    }
    if (page.visibility === 'team') {
      const isMember = await spaceService.requireSpaceAccess(userId, page.space_id);
      if (!isMember) return null;
    }
    // 'public' visible to anyone with space access

    const myRole = await spaceService.getSpaceRole(userId, page.space_id);

    // Log view action
    auditService.log(userId, 'view', 'page', pageId, { title: page.title });

    return { ...page, my_role: myRole };
  }

  async create(spaceId: string, userId: string, title: string = 'Untitled', parentId: string | null = null, content: string = '{"type":"doc","content":[{"type":"paragraph"}]}', visibility: Visibility = 'team'): Promise<Page> {
    const canCreate = await spaceService.canEdit(userId, spaceId);
    if (!canCreate) throw new Error('Only editors and admins can create pages');

    const id = uuidv4();
    const slug = title.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');

    run(
      'INSERT INTO pages (id, space_id, parent_id, title, content, slug, visibility, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [id, spaceId, parentId, title, content, slug, visibility, userId]
    );

    // Update FTS index
    try {
      const space = getOne('SELECT name FROM spaces WHERE id = ?', [spaceId]);
      run(
        'INSERT INTO pages_fts(page_id, title, content, space_name) VALUES (?, ?, ?, ?)',
        [id, title, content, space?.name || '']
      );
    } catch (e) {
      // FTS update failure is non-fatal
    }

    auditService.log(userId, 'create', 'page', id, { title, visibility });
    return getOne('SELECT * FROM pages WHERE id = ?', [id]);
  }

  async update(pageId: string, userId: string, updates: { title?: string; content?: string; sort_order?: number; parent_id?: string | null; visibility?: Visibility }): Promise<Page | null> {
    const page = getOne('SELECT * FROM pages WHERE id = ?', [pageId]);
    if (!page) return null;

    const canUpdate = await spaceService.canEdit(userId, page.space_id);
    if (!canUpdate) throw new Error('Only editors and admins can edit pages');

    // Save version snapshot
    query(
      'INSERT INTO page_versions (id, page_id, content, created_by) VALUES (?, ?, ?, ?)',
      [uuidv4(), pageId, page.content, userId]
    );

    // Build UPDATE dynamically to avoid RETURNING clause (SQLite compatibility)
    const setParts: string[] = ['updated_at = CURRENT_TIMESTAMP'];
    const updateParams: any[] = [];
    if (updates.title !== undefined) { setParts.push('title = ?'); updateParams.push(updates.title); }
    if (updates.content !== undefined) {
      // content arrives as string (from frontend JSON.stringify), store as-is
      const c = updates.content;
      const contentStr = typeof c === 'string' ? c : JSON.stringify(c);
      setParts.push('content = ?'); updateParams.push(contentStr);
    }
    if (updates.sort_order !== undefined) { setParts.push('sort_order = ?'); updateParams.push(updates.sort_order); }
    if (updates.parent_id !== undefined) { setParts.push('parent_id = ?'); updateParams.push(updates.parent_id); }
    if (updates.visibility !== undefined) { setParts.push('visibility = ?'); updateParams.push(updates.visibility); }
    updateParams.push(pageId);

    run(`UPDATE pages SET ${setParts.join(', ')} WHERE id = ?`, updateParams);

    // Update FTS index
    try {
      const updated = getOne('SELECT * FROM pages WHERE id = ?', [pageId]);
      if (updated) {
        run('DELETE FROM pages_fts WHERE page_id = ?', [pageId]);
        const space = getOne('SELECT name FROM spaces WHERE id = ?', [updated.space_id]);
        run(
          'INSERT INTO pages_fts(page_id, title, content, space_name) VALUES (?, ?, ?, ?)',
          [pageId, updated.title, updated.content, space?.name || '']
        );
      }
    } catch (e) {
      // FTS update failure is non-fatal
    }

    auditService.log(userId, 'update', 'page', pageId, { title: updates.title });
    // Return updated page
    return getOne('SELECT * FROM pages WHERE id = ?', [pageId]);
  }

  async delete(pageId: string, userId: string): Promise<boolean> {
    const page = getOne('SELECT * FROM pages WHERE id = ?', [pageId]);
    if (!page) return false;

    const isAdminUser = await spaceService.isAdmin(userId, page.space_id);
    const isCreator = page.created_by === userId;
    if (!isAdminUser && !isCreator) {
      throw new Error('Permission denied');
    }

    query('DELETE FROM pages WHERE id = ?', [pageId]);

    // Update FTS index
    try {
      run('DELETE FROM pages_fts WHERE page_id = ?', [pageId]);
    } catch (e) {
      // FTS update failure is non-fatal
    }

    auditService.log(userId, 'delete', 'page', pageId, { title: page.title });
    return true;
  }

  // Version history
  async getVersions(pageId: string, userId: string): Promise<PageVersion[]> {
    const page = getOne('SELECT space_id FROM pages WHERE id = ?', [pageId]);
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
    const page = getOne('SELECT space_id FROM pages WHERE id = ?', [pageId]);
    if (!page) throw new Error('Page not found');

    const canUpdate = await spaceService.canEdit(userId, page.space_id);
    if (!canUpdate) throw new Error('Permission denied');

    const version = getOne(
      'SELECT * FROM page_versions WHERE id = ? AND page_id = ?',
      [versionId, pageId]
    );
    if (!version) throw new Error('Version not found');

    query('UPDATE pages SET content = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [version.content, pageId]);
    return true;
  }

  // Search using FTS5
  async search(queryStr: string, userId: string): Promise<Page[]> {
    if (!queryStr.trim()) return [];

    try {
      // Try FTS5 search first
      const results = getAll(`
        SELECT p.*, s.name as space_name,
               bm25(pages_fts) as rank
        FROM pages_fts
        JOIN pages p ON pages_fts.page_id = p.id
        LEFT JOIN spaces s ON p.space_id = s.id
        WHERE pages_fts MATCH ?
        AND (
          s.owner_id = ?
          OR s.id IN (SELECT space_id FROM space_members WHERE user_id = ?)
          OR p.created_by = ?
        )
        ORDER BY rank
        LIMIT 50
      `, [queryStr + '*', userId, userId, userId]);
      return results;
    } catch (e) {
      // Fallback to LIKE search if FTS fails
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
}

export const pageService = new PageService();
