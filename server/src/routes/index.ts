import { Router } from 'express';
import { authService } from '../services/authService.js';
import { spaceService } from '../services/spaceService.js';
import { pageService } from '../services/pageService.js';
import { inviteService } from '../services/inviteService.js';
import { templateService } from '../services/templateService.js';
import { commentService } from '../services/commentService.js';
import { notificationService } from '../services/notificationService.js';
import { analyticsService } from '../services/analyticsService.js';
import { webhookService } from '../services/webhookService.js';
import exportRouter from './export.js';
import auditRouter from './audit.js';
import { tenantMiddleware, requireSpace } from '../middleware/tenantMiddleware.js';

const router = Router();

// Apply tenant middleware to all API routes
router.use(tenantMiddleware);

// ============ MIDDLEWARE ============
function authenticate(req: any, res: any, next: any) {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  try {
    const token = auth.split(' ')[1];
    const decoded = authService.verifyToken(token);
    req.user = decoded;
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid token' });
  }
}

async function requireAdmin(req: any, res: any, next: any) {
  if (req.user!.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }
  next();
}

// ============ AUTH ROUTES ============
router.post('/auth/register', async (req, res) => {
  try {
    const { username, email, password, inviteCode } = req.body;
    const result = await authService.register(username, email, password, inviteCode);
    res.json(result);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const result = await authService.login(email, password);
    res.json(result);
  } catch (err: any) {
    res.status(401).json({ error: err.message });
  }
});

router.get('/auth/me', authenticate, async (req, res) => {
  try {
    const user = await authService.getMe(req.user!.id);
    res.json(user);
  } catch (err: any) {
    res.status(404).json({ error: err.message });
  }
});

router.get('/users', authenticate, async (req, res) => {
  try {
    const search = req.query.search as string || '';
    const users = await authService.getAllUsers(search);
    res.json(users);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/users/current-space - Switch current active space (multi-tenancy)
router.patch('/users/current-space', authenticate, async (req, res) => {
  try {
    const { spaceId } = req.body;
    if (!spaceId) {
      return res.status(400).json({ error: 'spaceId required' });
    }
    await authService.setCurrentSpace(req.user!.id, spaceId);
    res.json({ success: true, current_space_id: spaceId });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// ============ INVITE ROUTES ============
// POST /api/invites - Create invite code (admin only)
router.post('/invites', authenticate, requireAdmin, async (req, res) => {
  try {
    const { spaceId, email, role, expiresInDays } = req.body;
    const invite = await inviteService.createInvite({
      createdBy: req.user!.id,
      spaceId,
      email,
      role: 'editor',
      expiresInDays: expiresInDays || 7
    });
    res.json(invite);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// GET /api/invites - List invite codes (admin only)
router.get('/invites', authenticate, requireAdmin, async (req, res) => {
  try {
    const invites = await inviteService.listInvites();
    res.json(invites);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/invites/:code/validate - Validate invite code (public)
router.get('/invites/:code/validate', async (req, res) => {
  try {
    const result = await inviteService.validateInvite(req.params.code);
    if (!result.valid) {
      return res.status(400).json({ error: result.error });
    }
    const invite = result.invite!;
    let spaceName = 'KB Pang';
    if (invite.space_id) {
      const space = await spaceService.getById(invite.space_id, req.user?.id || '');
      spaceName = space?.name || 'KB Pang';
    }
    res.json({
      code: invite.code,
      spaceName,
      email: invite.email,
      role: invite.role,
      expiresAt: invite.expires_at
    });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// POST /api/invites/:code/accept - Accept invite and register (public)
router.post('/invites/:code/accept', async (req, res) => {
  try {
    const { username, email, password } = req.body;
    const result = await inviteService.acceptInvite(req.params.code, username, email, password);
    res.json(result);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// DELETE /api/invites/:id - Delete invite code (admin only)
router.delete('/invites/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    await inviteService.deleteInvite(req.params.id, req.user!.id);
    res.json({ success: true });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// ============ ADMIN ROUTES ============
router.get('/admin/users', authenticate, requireAdmin, async (req, res) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const search = req.query.search as string || '';
    const result = await authService.getUsersPaginated(page, limit, search);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/admin/users', authenticate, requireAdmin, async (req, res) => {
  try {
    const { username, email, password, role } = req.body;
    if (!username || !email || !password) {
      res.status(400).json({ error: '用户名、邮箱、密码不能为空' });
      return;
    }
    await authService.createUserByAdmin(username, email, password, 'editor');
    res.json({ success: true });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.put('/admin/users/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    const { role } = req.body;
    await authService.updateUserRole(req.params.id, role, req.user!.id);
    res.json({ success: true });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.put('/admin/users/:id/password', authenticate, requireAdmin, async (req, res) => {
  try {
    const { password } = req.body;
    await authService.resetPassword(req.params.id, password);
    res.json({ success: true });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.delete('/admin/users/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    await authService.deleteUser(req.params.id, req.user!.id);
    res.json({ success: true });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// ============ SPACE ROUTES ============
router.get('/spaces', authenticate, async (req, res) => {
  try {
    const spaces = await spaceService.getAll(req.user!.id);
    res.json(spaces);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/spaces', authenticate, async (req, res) => {
  try {
    const { name, description, icon } = req.body;
    if (!name) return res.status(400).json({ error: 'Name required' });
    const space = await spaceService.create(name, req.user!.id, description, icon);
    res.json(space);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/spaces/:id', authenticate, async (req, res) => {
  try {
    const space = await spaceService.getById(req.params.id, req.user!.id);
    if (!space) return res.status(404).json({ error: 'Not found' });
    res.json(space);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/spaces/:id', authenticate, async (req, res) => {
  try {
    const { name, description, icon } = req.body;
    const space = await spaceService.update(req.params.id, req.user!.id, { name, description, icon });
    if (!space) return res.status(404).json({ error: 'Not found' });
    res.json(space);
  } catch (err: any) {
    res.status(403).json({ error: err.message });
  }
});

router.delete('/spaces/:id', authenticate, async (req, res) => {
  try {
    const success = await spaceService.delete(req.params.id, req.user!.id);
    if (!success) return res.status(404).json({ error: 'Not found' });
    res.json({ success: true });
  } catch (err: any) {
    res.status(403).json({ error: err.message });
  }
});

// GET /api/spaces/:id/stats - Get space stats
router.get('/spaces/:spaceId/stats', authenticate, async (req, res) => {
  try {
    const stats = await analyticsService.getSpaceStats(req.params.spaceId);
    res.json(stats);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ============ SPACE MEMBERS ROUTES ============
router.get('/spaces/:spaceId/members', authenticate, async (req, res) => {
  try {
    const members = await spaceService.getMembers(req.params.spaceId, req.user!.id);
    if (!members) return res.status(404).json({ error: 'Space not found' });
    res.json(members);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/spaces/:spaceId/members', authenticate, async (req, res) => {
  try {
    const { email, role } = req.body;
    const member = await spaceService.addMember(req.params.spaceId, req.user!.id, email, role);
    if (!member) return res.status(404).json({ error: 'Space not found' });
    res.json(member);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.put('/spaces/:spaceId/members/:userId', authenticate, async (req, res) => {
  try {
    const { role } = req.body;
    await spaceService.updateMemberRole(req.params.spaceId, req.user!.id, req.params.userId, role);
    res.json({ success: true });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.delete('/spaces/:spaceId/members/:userId', authenticate, async (req, res) => {
  try {
    await spaceService.removeMember(req.params.spaceId, req.user!.id, req.params.userId);
    res.json({ success: true });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// ============ PAGE ROUTES ============
router.get('/spaces/:spaceId/pages', authenticate, async (req, res) => {
  try {
    const pages = await pageService.getBySpace(req.params.spaceId, req.user!.id);
    res.json(pages);
  } catch (err: any) {
    res.status(403).json({ error: err.message });
  }
});

router.post('/spaces/:spaceId/pages', authenticate, async (req, res) => {
  try {
    const { title, parent_id, template_id } = req.body;
    let content = null;
    if (template_id) {
      content = templateService.applyTemplate(template_id);
    }
    const page = await pageService.create(req.params.spaceId, req.user!.id, title, parent_id, content);
    res.json(page);
  } catch (err: any) {
    res.status(403).json({ error: err.message });
  }
});

router.get('/pages/:id', authenticate, async (req, res) => {
  try {
    const page = await pageService.getById(req.params.id, req.user!.id);
    if (!page) return res.status(404).json({ error: 'Not found' });
    res.json(page);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/pages/:id', authenticate, async (req, res) => {
  try {
    const { title, content, sort_order, parent_id, visibility } = req.body;
    const page = await pageService.update(req.params.id, req.user!.id, { title, content, sort_order, parent_id, visibility });
    if (!page) return res.status(404).json({ error: 'Not found' });
    res.json(page);
  } catch (err: any) {
    res.status(403).json({ error: err.message });
  }
});

router.patch('/pages/:id', authenticate, async (req, res) => {
  try {
    const { visibility } = req.body;
    if (!visibility) return res.status(400).json({ error: 'visibility required' });
    const page = await pageService.update(req.params.id, req.user!.id, { visibility });
    if (!page) return res.status(404).json({ error: 'Not found' });
    res.json(page);
  } catch (err: any) {
    res.status(403).json({ error: err.message });
  }
});

router.delete('/pages/:id', authenticate, async (req, res) => {
  try {
    const success = await pageService.delete(req.params.id, req.user!.id);
    if (!success) return res.status(404).json({ error: 'Not found' });
    res.json({ success: true });
  } catch (err: any) {
    res.status(403).json({ error: err.message });
  }
});

// POST /api/pages/from-template/:templateId - Create a new page from a template
router.post('/pages/from-template/:templateId', authenticate, async (req, res) => {
  try {
    const { title, space_id, parent_id } = req.body;
    const spaceId = space_id || req.user?.current_space_id;
    if (!spaceId) {
      return res.status(400).json({ error: 'space_id is required (or set current_space_id on user)' });
    }

    // Apply template to get content
    const content = templateService.applyTemplate(req.params.templateId);
    const pageTitle = title || '新页面';

    const page = await pageService.create(spaceId, req.user!.id, pageTitle, parent_id, content);
    res.json(page);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// ============ VERSION ROUTES ============
router.get('/pages/:id/versions', authenticate, async (req, res) => {
  try {
    const versions = await pageService.getVersions(req.params.id, req.user!.id);
    res.json(versions);
  } catch (err: any) {
    res.status(403).json({ error: err.message });
  }
});

router.post('/pages/:id/versions/:versionId/restore', authenticate, async (req, res) => {
  try {
    await pageService.restoreVersion(req.params.id, req.params.versionId, req.user!.id);
    res.json({ success: true });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// ============ SEARCH ROUTE ============
router.get('/search', authenticate, async (req, res) => {
  try {
    const { q } = req.query;
    if (!q) return res.json([]);
    const results = await pageService.search(q as string, req.user!.id);
    res.json(results);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ============ EXPORT ROUTES ============
router.get('/pages/:id/export', authenticate, async (req, res, next) => {
  // Delegate to export router
  (req.params as any).pageId = req.params.id;
  exportRouter(req, res, next);
});

// ============ AUDIT LOG ROUTES ============
router.use('/audit_logs', auditRouter);

// ============ TEMPLATE ROUTES ============

// GET /api/templates - List templates (system + space)
router.get('/templates', authenticate, async (req, res) => {
  try {
    const spaceId = req.query.space_id as string || undefined;
    const templates = await templateService.list(spaceId);
    res.json(templates);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/templates/:id - Get single template
router.get('/templates/:id', authenticate, async (req, res) => {
  try {
    const tpl = await templateService.getById(req.params.id);
    if (!tpl) return res.status(404).json({ error: 'Not found' });
    res.json(tpl);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/templates - Create template (admin)
router.post('/templates', authenticate, requireAdmin, async (req, res) => {
  try {
    const { name, description, icon, content, spaceId } = req.body;
    if (!name || !content) return res.status(400).json({ error: 'name and content required' });
    const tpl = await templateService.create({ name, description, icon, content, spaceId: spaceId || null, createdBy: req.user!.id });
    res.json(tpl);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// PUT /api/templates/:id - Update template (admin)
router.put('/templates/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    const { name, description, icon, content } = req.body;
    const tpl = await templateService.update(req.params.id, { name, description, icon, content });
    if (!tpl) return res.status(404).json({ error: 'Not found' });
    res.json(tpl);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// DELETE /api/templates/:id - Delete template (admin, non-system only)
router.delete('/templates/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    await templateService.delete(req.params.id);
    res.json({ success: true });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// ============ COMMENT ROUTES ============

// GET /api/pages/:pageId/comments - List comments
router.get('/pages/:pageId/comments', authenticate, async (req, res) => {
  try {
    const comments = await commentService.listByPage(req.params.pageId);
    res.json(comments);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/pages/:pageId/comments - Create comment
router.post('/pages/:pageId/comments', authenticate, async (req, res) => {
  try {
    const { content, parent_id, mentions } = req.body;
    if (!content?.trim()) return res.status(400).json({ error: 'content required' });

    const comment = await commentService.create({
      pageId: req.params.pageId,
      content: content.trim(),
      parentId: parent_id || null,
      mentions: mentions || [],
      createdBy: req.user!.id
    });

    // Notifications
    const page = await pageService.getById(req.params.pageId, req.user!.id);
    if (page) {
      await notificationService.notifyComment(req.user!.id, req.params.pageId, page.title, req.user!.username);
      if (mentions?.length > 0) {
        await notificationService.notifyMentions(mentions, req.user!.username, req.params.pageId, page.title, content);
      }
    }

    res.json(comment);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// PUT /api/comments/:id - Update comment
router.put('/comments/:id', authenticate, async (req, res) => {
  try {
    const { content, mentions } = req.body;
    const comment = await commentService.update(req.params.id, { content, mentions }, req.user!.id);
    if (!comment) return res.status(404).json({ error: 'Not found' });
    res.json(comment);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// DELETE /api/comments/:id - Delete comment
router.delete('/comments/:id', authenticate, async (req, res) => {
  try {
    const isAdmin = req.user!.role === 'admin';
    await commentService.delete(req.params.id, req.user!.id, isAdmin);
    res.json({ success: true });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// GET /api/pages/:pageId/comments/count - Comment count
router.get('/pages/:pageId/comments/count', authenticate, async (req, res) => {
  try {
    const count = commentService.countByPage(req.params.pageId);
    res.json({ count });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ============ NOTIFICATION ROUTES ============

// GET /api/notifications - List notifications
router.get('/notifications', authenticate, async (req, res) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const result = await notificationService.list(req.user!.id, page, limit);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/notifications/count - Unread count
router.get('/notifications/count', authenticate, async (req, res) => {
  try {
    const count = notificationService.getUnreadCount(req.user!.id);
    res.json({ unread: count });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/notifications/:id/read - Mark as read
router.put('/notifications/:id/read', authenticate, async (req, res) => {
  try {
    await notificationService.markRead(req.params.id, req.user!.id);
    res.json({ success: true });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// PUT /api/notifications/read-all - Mark all as read
router.put('/notifications/read-all', authenticate, async (req, res) => {
  try {
    await notificationService.markAllRead(req.user!.id);
    res.json({ success: true });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// DELETE /api/notifications/:id - Delete notification
router.delete('/notifications/:id', authenticate, async (req, res) => {
  try {
    await notificationService.delete(req.params.id, req.user!.id);
    res.json({ success: true });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// ============ ANALYTICS ROUTES ============
// (already defined above)

// ============ WEBHOOK ROUTES ============

// GET /api/spaces/:spaceId/webhooks - List webhooks for space
router.get('/spaces/:spaceId/webhooks', authenticate, async (req, res) => {
  try {
    const webhooks = webhookService.listBySpace(req.params.spaceId);
    res.json(webhooks);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/spaces/:spaceId/webhooks - Create webhook
router.post('/spaces/:spaceId/webhooks', authenticate, requireAdmin, async (req, res) => {
  try {
    const { provider, webhook_url, secret, events } = req.body;
    if (!provider || !webhook_url) return res.status(400).json({ error: 'provider and webhook_url required' });
    const wh = await webhookService.create({
      spaceId: req.params.spaceId,
      provider,
      webhookUrl: webhook_url,
      secret,
      events: events || ['comment', 'mention', 'page_update']
    });
    res.json(wh);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// PUT /api/webhooks/:id - Update webhook
router.put('/webhooks/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    const { webhook_url, secret, enabled, events } = req.body;
    const wh = await webhookService.update(req.params.id, { webhookUrl: webhook_url, secret, enabled, events });
    if (!wh) return res.status(404).json({ error: 'Not found' });
    res.json(wh);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// DELETE /api/webhooks/:id - Delete webhook
router.delete('/webhooks/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    webhookService.delete(req.params.id);
    res.json({ success: true });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// POST /api/webhooks/:id/test - Test webhook
router.post('/webhooks/:id/test', authenticate, requireAdmin, async (req, res) => {
  try {
    const { getOne } = await import('../db/database.js');
    const wh = getOne('SELECT * FROM space_webhooks WHERE id = ?', [req.params.id]);
    if (!wh) return res.status(404).json({ error: 'Not found' });
    const { webhookService: ws } = await import('../services/webhookService.js');
    const token = req.headers.authorization?.split(' ')[1];
    const decoded = token ? require('../services/authService.js').authService.verifyToken(token) : null;
    await ws.trigger(wh.space_id, 'comment', {
      pageTitle: '测试页面',
      actorName: req.user?.username || 'KB Pang',
      content: '这是一条测试消息',
      link: '/page/test'
    });
    res.json({ success: true });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});
router.post('/pages/:pageId/views', authenticate, async (req, res) => {
  try {
    const { duration_seconds } = req.body;
    await analyticsService.recordView({
      pageId: req.params.pageId,
      userId: req.user!.id,
      durationSeconds: duration_seconds
    });
    res.json({ success: true });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// GET /api/pages/:pageId/stats - Get page stats
router.get('/pages/:pageId/stats', authenticate, async (req, res) => {
  try {
    const stats = await analyticsService.getStats(req.params.pageId);
    res.json(stats || { page_id: req.params.pageId, view_count: 0, unique_viewers: 0, last_viewed_at: null });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/pages/:pageId/viewers - Get recent viewers
router.get('/pages/:pageId/viewers', authenticate, async (req, res) => {
  try {
    const viewers = await analyticsService.getViewers(req.params.pageId);
    res.json(viewers);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
