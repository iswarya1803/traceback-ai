import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../middleware/auth.js';
import { USER_ROLES } from '../schemas/domain.js';
import { getRepository } from '../services/repository.js';
import { sanitizeUntrustedText } from '../utils/security.js';

export const authRouter = Router();

const UpdateProfileSchema = z.object({
  displayName: z.string().trim().min(2).max(60),
  role: z.enum(USER_ROLES).optional()
});

authRouter.get('/me', authenticate, async (req, res, next) => {
  try {
    const repo = getRepository();
    const profile = await repo.getUser(req.user!.uid);
    res.json({
      user: profile ?? {
        uid: req.user!.uid,
        email: req.user!.email,
        displayName: req.user!.displayName,
        role: req.user!.role,
        createdAt: new Date().toISOString()
      }
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/profile', authenticate, async (req, res, next) => {
  try {
    const parsed = UpdateProfileSchema.parse(req.body);
    const repo = getRepository();
    const existing = await repo.getUser(req.user!.uid);

    // Prevent non-admin users from escalating themselves to admin in production
    let nextRole = existing?.role ?? req.user!.role;
    if (parsed.role) {
      if (parsed.role === 'admin' && req.user!.role !== 'admin' && !req.user!.isDemoUser) {
        res.status(403).json({
          error: 'Only administrators can assign the admin role.',
          code: 'ROLE_ESCALATION_DENIED'
        });
        return;
      }
      nextRole = parsed.role;
    }

    const profile = await repo.upsertUser({
      uid: req.user!.uid,
      email: req.user!.email,
      displayName: sanitizeUntrustedText(parsed.displayName, 60),
      role: nextRole,
      createdAt: existing?.createdAt ?? new Date().toISOString()
    });

    res.json({ user: profile });
  } catch (err) {
    next(err);
  }
});
