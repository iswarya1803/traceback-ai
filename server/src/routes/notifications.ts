import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { getRepository } from '../services/repository.js';

export const notificationsRouter = Router();

notificationsRouter.get('/', authenticate, async (req, res, next) => {
  try {
    const repo = getRepository();
    const notifications = await repo.listNotifications(req.user!.uid, 50);
    const unreadCount = notifications.filter((n) => !n.read).length;
    res.json({ notifications, unreadCount });
  } catch (err) {
    next(err);
  }
});

notificationsRouter.patch('/:id/read', authenticate, async (req, res, next) => {
  try {
    const repo = getRepository();
    const ok = await repo.markNotificationRead(String(req.params.id), req.user!.uid);
    if (!ok) {
      throw new AppError(404, 'Notification not found.', 'NOT_FOUND');
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});
