import { v4 as uuidv4 } from 'uuid';
import { query, getOne, getAll, run } from '../db/database.js';
import type { PageComment } from '../types/index.js';

export interface PageComment {
  id: string;
  page_id: string;
  parent_id: string | null;
  content: string;
  mentions: string; // JSON array of user IDs
  created_by: string;
  author_name?: string;
  author_username?: string;
  created_at: string;
  updated_at: string;
  deleted_at?: string | null;
  replies?: PageComment[];
}

export class CommentService {
  /** List comments for a page (nested) */
  async listByPage(pageId: string): Promise<PageComment[]> {
    const comments = getAll(`
      SELECT c.*, u.username as author_name
      FROM page_comments c
      LEFT JOIN users u ON c.created_by = u.id
      WHERE c.page_id = ? AND c.deleted_at IS NULL
      ORDER BY c.created_at ASC
    `, [pageId]) as PageComment[];

    // Build nested tree
    const map = new Map<string, PageComment>();
    const roots: PageComment[] = [];

    comments.forEach(c => {
      c.mentions = c.mentions || '[]';
      c.replies = [];
      map.set(c.id, c);
    });

    comments.forEach(c => {
      if (c.parent_id && map.has(c.parent_id)) {
        map.get(c.parent_id)!.replies!.push(c);
      } else {
        roots.push(c);
      }
    });

    return roots;
  }

  /** Create a comment */
  async create(data: {
    pageId: string;
    content: string;
    parentId?: string | null;
    mentions?: string[];
    createdBy: string;
  }): Promise<PageComment> {
    const id = uuidv4();
    run(`
      INSERT INTO page_comments (id, page_id, parent_id, content, mentions, created_by, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
    `, [
      id,
      data.pageId,
      data.parentId || null,
      data.content,
      JSON.stringify(data.mentions || []),
      data.createdBy
    ]);
    return this.getById(id)!;
  }

  /** Get a single comment */
  async getById(id: string): Promise<PageComment | null> {
    return getOne(`
      SELECT c.*, u.username as author_name
      FROM page_comments c
      LEFT JOIN users u ON c.created_by = u.id
      WHERE c.id = ?
    `, [id]);
  }

  /** Update a comment (author only) */
  async update(id: string, data: { content?: string; mentions?: string[] }, userId: string): Promise<PageComment | null> {
    const existing = await this.getById(id);
    if (!existing) return null;
    if (existing.created_by !== userId) throw new Error('Not authorized');

    run(`
      UPDATE page_comments
      SET content = ?, mentions = ?, updated_at = datetime('now')
      WHERE id = ?
    `, [
      data.content ?? existing.content,
      JSON.stringify(data.mentions || JSON.parse(existing.mentions || '[]')),
      id
    ]);
    return this.getById(id);
  }

  /** Soft delete a comment */
  async delete(id: string, userId: string, isAdmin: boolean): Promise<boolean> {
    const existing = await this.getById(id);
    if (!existing) return false;
    if (existing.created_by !== userId && !isAdmin) throw new Error('Not authorized');

    run(`UPDATE page_comments SET deleted_at = datetime('now') WHERE id = ?`, [id]);
    return true;
  }

  /** Count comments on a page */
  countByPage(pageId: string): number {
    const row = getOne(
      `SELECT COUNT(*) as cnt FROM page_comments WHERE page_id = ? AND deleted_at IS NULL`,
      [pageId]
    );
    return row?.cnt || 0;
  }
}

export const commentService = new CommentService();
