import { v4 as uuidv4 } from 'uuid';
import { query, getOne, getAll, run } from '../db/database.js';
import type { PageTemplate } from '../types/index.js';

export interface PageTemplate {
  id: string;
  space_id: string | null;
  name: string;
  description: string;
  icon: string;
  content: string;
  created_by: string;
  author_name?: string;
  is_system: number;
  created_at: string;
  updated_at: string;
}

export class TemplateService {
  /** List templates available to a user (system + space-specific) */
  async list(spaceId?: string): Promise<PageTemplate[]> {
    if (spaceId) {
      // System-wide + this space's templates
      return getAll(`
        SELECT t.*, u.username as author_name
        FROM page_templates t
        LEFT JOIN users u ON t.created_by = u.id
        WHERE t.space_id IS NULL OR t.space_id = ?
        ORDER BY t.is_system DESC, t.created_at ASC
      `, [spaceId]);
    }
    return getAll(`
      SELECT t.*, u.username as author_name
      FROM page_templates t
      LEFT JOIN users u ON t.created_by = u.id
      WHERE t.space_id IS NULL
      ORDER BY t.is_system DESC, t.created_at ASC
    `, []);
  }

  /** Get a single template */
  async getById(id: string): Promise<PageTemplate | null> {
    return getOne(`
      SELECT t.*, u.username as author_name
      FROM page_templates t
      LEFT JOIN users u ON t.created_by = u.id
      WHERE t.id = ?
    `, [id]);
  }

  /** Create a template */
  async create(data: {
    name: string;
    description?: string;
    icon?: string;
    content: string;
    spaceId?: string | null;
    createdBy: string;
    isSystem?: boolean;
  }): Promise<PageTemplate> {
    const id = uuidv4();
    run(`
      INSERT INTO page_templates (id, space_id, name, description, icon, content, created_by, is_system, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
    `, [
      id,
      data.spaceId || null,
      data.name,
      data.description || '',
      data.icon || '📋',
      data.content,
      data.createdBy,
      data.isSystem ? 1 : 0
    ]);
    return this.getById(id)!;
  }

  /** Update a template */
  async update(id: string, data: {
    name?: string;
    description?: string;
    icon?: string;
    content?: string;
  }): Promise<PageTemplate | null> {
    const existing = await this.getById(id);
    if (!existing) return null;

    run(`
      UPDATE page_templates
      SET name = ?, description = ?, icon = ?, content = ?, updated_at = datetime('now')
      WHERE id = ?
    `, [
      data.name ?? existing.name,
      data.description ?? existing.description,
      data.icon ?? existing.icon,
      data.content ?? existing.content,
      id
    ]);
    return this.getById(id);
  }

  /** Delete a template (non-system only) */
  async delete(id: string): Promise<boolean> {
    const existing = await this.getById(id);
    if (!existing) return false;
    if (existing.is_system) throw new Error('Cannot delete system template');

    run('DELETE FROM page_templates WHERE id = ?', [id]);
    return true;
  }

  /** Apply a template to create a new page */
  applyTemplate(templateId: string): string {
    const tpl = getOne('SELECT content FROM page_templates WHERE id = ?', [templateId]);
    if (!tpl) throw new Error('Template not found');
    return tpl.content;
  }
}

export const templateService = new TemplateService();
