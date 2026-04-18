import { Router } from 'express';
import { authService } from '../services/authService.js';
import { auditService } from '../services/auditService.js';

const router = Router();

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

// GET /api/audit_logs?page_id=xxx (admin or filter by page)
router.get('/', authenticate, async (req, res) => {
  try {
    const { page_id } = req.query;

    // Non-admin users can only see logs for their own actions
    if (req.user!.role !== 'admin') {
      // Return only the user's own actions
      const logs = auditService.getByPage(page_id as string, 50);
      return res.json(logs.filter(l => l.user_id === req.user!.id));
    }

    // Admin can see all logs
    if (page_id) {
      const logs = auditService.getByPage(page_id as string);
      return res.json(logs);
    }
    const limit = parseInt(req.query.limit as string) || 100;
    const logs = auditService.getAll(limit);
    return res.json(logs);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

export default router;
