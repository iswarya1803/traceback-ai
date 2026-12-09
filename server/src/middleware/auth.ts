import type { NextFunction, Request, Response } from 'express';
import { config } from '../config/env.js';
import { getFirebaseRuntime } from '../config/firebase.js';
import { USER_ROLES, type UserRole } from '../schemas/domain.js';
import { getRepository } from '../services/repository.js';
import { AppError } from './errorHandler.js';

export interface AuthenticatedUser {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  isDemoUser: boolean;
}

declare module 'express-serve-static-core' {
  interface Request {
    user?: AuthenticatedUser;
  }
}

function parseDemoToken(rawHeader: string): AuthenticatedUser | null {
  // Format: "Bearer demo:<uid>:<role>:<displayName>"
  const match = /^Bearer\s+demo:([a-zA-Z0-9_-]{3,40}):(owner|finder|admin)(?::([^:]{1,60}))?$/i.exec(
    rawHeader.trim()
  );
  if (!match || !match[1] || !match[2]) return null;
  const uid = match[1];
  const role = match[2].toLowerCase() as UserRole;
  const displayName = match[3]?.trim() || `Demo ${role}`;
  return {
    uid,
    email: `${uid}@demo.traceback.ai`,
    displayName,
    role,
    isDemoUser: true
  };
}

export async function resolveUserFromRequest(req: Request): Promise<AuthenticatedUser | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader) return null;

  if (config.allowDemoAuth && authHeader.startsWith('Bearer demo:')) {
    const demoUser = parseDemoToken(authHeader);
    if (demoUser) {
      const repo = getRepository();
      const stored = await repo.getUser(demoUser.uid);
      if (stored) {
        return { ...demoUser, role: stored.role, displayName: stored.displayName };
      }
      await repo.upsertUser({
        uid: demoUser.uid,
        email: demoUser.email,
        displayName: demoUser.displayName,
        role: demoUser.role,
        createdAt: new Date().toISOString()
      });
      return demoUser;
    }
  }

  if (!authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) return null;

  const firebase = getFirebaseRuntime();
  if (!firebase.enabled || !firebase.auth) {
    throw new AppError(401, 'Firebase Authentication is not configured on this server.', 'AUTH_UNAVAILABLE');
  }

  try {
    const decoded = await firebase.auth.verifyIdToken(token);
    const repo = getRepository();
    const profile = await repo.getUser(decoded.uid);
    const claimRole = decoded.role as string | undefined;
    const validRole: UserRole =
      profile?.role ??
      (claimRole && USER_ROLES.includes(claimRole as UserRole) ? (claimRole as UserRole) : 'owner');

    return {
      uid: decoded.uid,
      email: decoded.email || `${decoded.uid}@user.traceback.ai`,
      displayName: profile?.displayName || decoded.name || decoded.email || 'TraceBack User',
      role: validRole,
      isDemoUser: false
    };
  } catch {
    throw new AppError(401, 'Invalid or expired authentication token.', 'INVALID_TOKEN');
  }
}

export async function authenticate(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const user = await resolveUserFromRequest(req);
    if (!user) {
      throw new AppError(401, 'Authentication required.', 'UNAUTHORIZED');
    }
    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
}

export async function optionalAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    req.user = (await resolveUserFromRequest(req)) ?? undefined;
    next();
  } catch {
    req.user = undefined;
    next();
  }
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError(401, 'Authentication required.', 'UNAUTHORIZED'));
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      next(
        new AppError(
          403,
          `Access denied. Required role: ${allowedRoles.join(' or ')}.`,
          'FORBIDDEN'
        )
      );
      return;
    }
    next();
  };
}
