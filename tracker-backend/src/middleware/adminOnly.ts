// middleware/adminOnly.ts
import { Request, Response, NextFunction } from 'express';

// Assuming you already have this global augmentation in auth.ts or index.d.ts
declare global {
  namespace Express {
    interface Request {
      user?: {
        id: number;
        role: string;
        name: string;
        employeeId: string;
        department: string;
      };
    }
  }
}

/**
 * Admin-only access middleware
 * Use this on any route that only Super Admin should access
 */
export const adminOnly = (req: Request, res: Response, next: NextFunction) => {
  // Check if user exists and has admin role
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  if (req.user.role !== 'admin') {
    return res.status(403).json({ 
      error: 'Access denied. Admin privileges required.' 
    });
  }

  // User is admin → proceed
  next();
};