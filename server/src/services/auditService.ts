import { v4 as uuidv4 } from 'uuid';
import { run, getAll } from '../db/database';
import type { AuditAction, AuditLog } from '../types/index.js';

export class AuditService {
  log(userId: string, action: AuditAction, resourceType: string, resourceId: string | null = null, details: Record<string, any> = {}): void {
    try {
      run(
        'INSERT INTO audit_logs (id, user_id, action, resource_type, resource_id, details) VALUES (?, ?, ?, ?, ?, ?)',
        [uuidv4(), userId, action, resourceType, resourceId, JSON.stringify(details)]
      );
    } catch (e) {
      // Audit logging failure is non-fatal
      console.error('Audit log failed:', e);
    }
  }

  getByPage(pageId: string, limit = 50): AuditLog[] {
    return getAll(`
      SELECT al.*, u.username
      FROM audit_logs al
      LEFT JOIN users u ON al.user_id = u.id
      WHERE al.resource_type = 'page' AND al.resource_id = ?
      ORDER BY al.created_at DESC
      LIMIT ?
    `, [pageId, limit]);
  }

  getAll(limit = 100): AuditLog[] {
    return getAll(`
      SELECT al.*, u.username
      FROM audit_logs al
      LEFT JOIN users u ON al.user_id = u.id
      ORDER BY al.created_at DESC
      LIMIT ?
    `, [limit]);
  }
}

export const auditService = new AuditService();
