import { v4 as uuidv4 } from 'uuid';
import { query, getOne, getAll, run } from '../db/database.js';
import { getAll as dbGetAll, getOne as dbGetOne } from '../db/database.js';
import type { Notification } from '../types/index.js';

export interface Notification {
  id: string;
  user_id: string;
  type: 'comment' | 'mention' | 'page_update' | 'space_invite' | 'system';
  title: string;
  body: string;
  link: string;
  is_read: number;
  created_at: string;
}

export class NotificationService {
  /** Create a notification */
  async create(data: {
    userId: string;
    type: Notification['type'];
    title: string;
    body?: string;
    link?: string;
  }): Promise<Notification> {
    const id = uuidv4();
    run(`
      INSERT INTO notifications (id, user_id, type, title, body, link, is_read, created_at)
      VALUES (?, ?, ?, ?, ?, ?, 0, datetime('now'))
    `, [id, data.userId, data.type, data.title, data.body || '', data.link || '']);
    return dbGetOne('SELECT * FROM notifications WHERE id = ?', [id]) as Notification;
  }

  /** List notifications for a user (paginated, unread first) */
  async list(userId: string, page = 1, limit = 20): Promise<{ notifications: Notification[]; total: number; unread: number }> {
    const offset = (page - 1) * limit;
    const notifications = dbGetAll(`
      SELECT * FROM notifications
      WHERE user_id = ?
      ORDER BY is_read ASC, created_at DESC
      LIMIT ? OFFSET ?
    `, [userId, limit, offset]) as Notification[];

    const totalRow = dbGetOne('SELECT COUNT(*) as cnt FROM notifications WHERE user_id = ?', [userId]);
    const unreadRow = dbGetOne('SELECT COUNT(*) as cnt FROM notifications WHERE user_id = ? AND is_read = 0', [userId]);

    return {
      notifications,
      total: totalRow?.cnt || 0,
      unread: unreadRow?.cnt || 0
    };
  }

  /** Mark as read */
  async markRead(id: string, userId: string): Promise<void> {
    run('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?', [id, userId]);
  }

  /** Mark all as read */
  async markAllRead(userId: string): Promise<void> {
    run('UPDATE notifications SET is_read = 1 WHERE user_id = ?', [userId]);
  }

  /** Get unread count */
  getUnreadCount(userId: string): number {
    const row = dbGetOne('SELECT COUNT(*) as cnt FROM notifications WHERE user_id = ? AND is_read = 0', [userId]);
    return row?.cnt || 0;
  }

  /** Delete a notification */
  async delete(id: string, userId: string): Promise<void> {
    run('DELETE FROM notifications WHERE id = ? AND user_id = ?', [id, userId]);
  }

  // ============ Triggers ============

  /** Notify page author when someone comments */
  async notifyComment(commenterId: string, pageId: string, pageTitle: string, commenterName: string): Promise<void> {
    const page = dbGetOne('SELECT created_by FROM pages WHERE id = ?', [pageId]);
    if (!page || page.created_by === commenterId) return; // Don't notify self

    const commenterUser = dbGetOne('SELECT username FROM users WHERE id = ?', [commenterId]);
    await this.create({
      userId: page.created_by,
      type: 'comment',
      title: `${commenterUser?.username || '有人'} 评论了你的页面`,
      body: pageTitle,
      link: `/page/${pageId}`
    });
  }

  /** Notify mentioned users */
  async notifyMentions(mentionedUserIds: string[], mentionerName: string, pageId: string, pageTitle: string, commentContent: string): Promise<void> {
    for (const userId of mentionedUserIds) {
      if (userId === mentionerName) continue; // Don't notify self
      await this.create({
        userId,
        type: 'mention',
        title: `${mentionerName} 在评论中提到了你`,
        body: pageTitle,
        link: `/page/${pageId}`
      });
    }
  }

  /** Notify page author + collaborators on update */
  async notifyPageUpdate(updaterId: string, pageId: string, pageTitle: string, updaterName: string): Promise<void> {
    const page = dbGetOne('SELECT created_by FROM pages WHERE id = ?', [pageId]);
    if (!page) return;

    // Notify author if different from updater
    if (page.created_by !== updaterId) {
      await this.create({
        userId: page.created_by,
        type: 'page_update',
        title: `${updaterName} 更新了你的页面`,
        body: pageTitle,
        link: `/page/${pageId}`
      });
    }
  }
}

export const notificationService = new NotificationService();
