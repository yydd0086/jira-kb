/**
 * Tenant Middleware - Multi-tenancy scoping
 * 
 * Extracts current_space_id from JWT token or X-Space-Id header,
 * validates access, and attaches spaceId to req.
 * 
 * All /api/* routes go through this middleware.
 */

import { Request, Response, NextFunction } from 'express';
import { authService } from '../services/authService.js';
import { spaceService } from '../services/spaceService.js';

// Extend Express Request to include tenant info
declare global {
  namespace Express {
    interface Request {
      spaceId?: string;
      user?: {
        id: string;
        username: string;
        email: string;
        role: string;
      };
    }
  }
}

/**
 * Extract and validate spaceId for the request.
 * Priority:
 * 1. X-Space-Id header (explicit client override)
 * 2. JWT token's current_space_id (auto from user's last selection)
 * 
 * Routes that don't need a space (like /api/spaces list) should be
 * called with X-Space-Id: "none" to skip validation.
 */
export async function tenantMiddleware(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  
  // Skip if no auth (authenticate middleware will handle that)
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next();
  }

  try {
    const token = authHeader.split(' ')[1];
    const decoded = authService.verifyToken(token);
    req.user = decoded;

    // Get user's current_space_id from database
    const user = authService.getMe(decoded.id);
    const currentSpaceId = (await user).current_space_id;

    // Check for explicit header override
    const headerSpaceId = req.headers['x-space-id'] as string | undefined;
    
    if (headerSpaceId && headerSpaceId !== 'none') {
      // Validate user has access to this space
      const hasAccess = await spaceService.requireSpaceAccess(decoded.id, headerSpaceId);
      if (!hasAccess) {
        return res.status(403).json({ error: 'Access denied to this space' });
      }
      req.spaceId = headerSpaceId;
    } else if (currentSpaceId) {
      // Use user's current space
      req.spaceId = currentSpaceId;
    } else {
      // No space set - some routes handle this gracefully (like spaces list)
      req.spaceId = undefined;
    }

    next();
  } catch (err: any) {
    if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Invalid token' });
    }
    return res.status(500).json({ error: err.message });
  }
}

/**
 * Require that a spaceId is set on the request.
 * Use for routes that operate within a space context.
 */
export function requireSpace(req: Request, res: Response, next: NextFunction) {
  if (!req.spaceId) {
    return res.status(400).json({ 
      error: 'No space selected',
      code: 'NO_SPACE_SELECTED',
      message: 'Please select a space before performing this action.'
    });
  }
  next();
}
