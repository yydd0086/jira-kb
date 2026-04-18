import { v4 as uuidv4 } from 'uuid';
import { query, getOne, getAll, run } from '../db/database.js';

export interface PageViewStats {
  page_id: string;
  view_count: number;
  unique_viewers: number;
  last_viewed_at: string | null;
}

export interface PageViewer {
  user_id: string;
  username: string;
  view_count: number;
  last_viewed_at: string;
}

export class AnalyticsService {
  /** Record a page view */
  async recordView(data: {
    pageId: string;
    userId?: string; // null for anonymous
    durationSeconds?: number;
  }): Promise<void> {
    // Log raw view
    run(`
      INSERT INTO page_views (id, page_id, user_id, duration_seconds, created_at)
      VALUES (?, ?, ?, ?, datetime('now'))
    `, [uuidv4(), data.pageId, data.userId || null, data.durationSeconds || 0]);

    // Update aggregated stats
    const existing = getOne('SELECT * FROM page_stats WHERE page_id = ?', [data.pageId]);

    if (existing) {
      // unique_viewers should only increment if this user has never viewed this page before
      // We check whether this user_id already has any prior views in page_views (excluding the one just inserted)
      const uniqueIncrement = data.userId
        ? (() => {
            // Count how many distinct views this user already had BEFORE this insert
            // (the just-inserted row is the latest, so we count rows with created_at < now)
            const prior = getOne(`
              SELECT COUNT(*) as cnt
              FROM page_views
              WHERE page_id = ? AND user_id = ? AND id != (
                SELECT id FROM page_views
                WHERE page_id = ? AND user_id = ?
                ORDER BY created_at DESC LIMIT 1
              )
            `, [data.pageId, data.userId, data.pageId, data.userId]);
            // If prior count is 0, this is the user's first view → increment unique
            return (prior?.cnt || 0) === 0 ? 1 : 0;
          })()
        : 0;

      run(`
        UPDATE page_stats
        SET view_count = view_count + 1,
            unique_viewers = unique_viewers + ?,
            last_viewed_at = datetime('now')
        WHERE page_id = ?
      `, [uniqueIncrement, data.pageId]);
    } else {
      run(`
        INSERT INTO page_stats (page_id, view_count, unique_viewers, last_viewed_at)
        VALUES (?, 1, ?, datetime('now'))
      `, [data.pageId, data.userId ? 1 : 0]);
    }
  }

  /** Get page stats */
  async getStats(pageId: string): Promise<PageViewStats | null> {
    return getOne('SELECT * FROM page_stats WHERE page_id = ?', [pageId]);
  }

  /** Get list of recent viewers */
  async getViewers(pageId: string, limit = 20): Promise<PageViewer[]> {
    return getAll(`
      SELECT
        pv.user_id,
        u.username,
        COUNT(*) as view_count,
        MAX(pv.created_at) as last_viewed_at
      FROM page_views pv
      LEFT JOIN users u ON pv.user_id = u.id
      WHERE pv.page_id = ? AND pv.user_id IS NOT NULL
      GROUP BY pv.user_id
      ORDER BY last_viewed_at DESC
      LIMIT ?
    `, [pageId, limit]);
  }

  /** Get total views for a space */
  async getSpaceStats(spaceId: string): Promise<{ totalViews: number; totalPages: number }> {
    const row = getOne(`
      SELECT
        COALESCE(SUM(ps.view_count), 0) as total_views,
        COUNT(DISTINCT p.id) as total_pages
      FROM pages p
      LEFT JOIN page_stats ps ON p.id = ps.page_id
      WHERE p.space_id = ?
    `, [spaceId]);
    return {
      totalViews: row?.total_views || 0,
      totalPages: row?.total_pages || 0
    };
  }
}

export const analyticsService = new AnalyticsService();
