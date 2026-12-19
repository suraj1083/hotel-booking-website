import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { serverConfig } from '../config.ts';
import { dbRepo } from '../db.ts';
import type { UserRole } from '../models.ts';

export interface AuthPrincipal {
  id: string;
  email: string;
  name: string;
  phone: string;
  role: UserRole;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthPrincipal;
}

interface JwtPayloadShape {
  sub: string;
  email: string;
  name: string;
  role: UserRole;
}

export function signAuthToken(principal: AuthPrincipal): string {
  const payload: JwtPayloadShape = {
    sub: principal.id,
    email: principal.email,
    name: principal.name,
    role: principal.role,
  };
  return jwt.sign(payload, serverConfig.jwtSecret, {
    expiresIn: serverConfig.jwtExpiresIn,
  });
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }

  const token = header.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Invalid authorization token.' });
    return;
  }

  try {
    const decoded = jwt.verify(token, serverConfig.jwtSecret) as JwtPayloadShape;
    if (!decoded || typeof decoded.sub !== 'string') {
      res.status(401).json({ error: 'Invalid session token.' });
      return;
    }

    if (decoded.sub === 'env-admin' && decoded.role === 'admin' && serverConfig.adminPasscode) {
      req.user = {
        id: 'env-admin',
        email: decoded.email,
        name: decoded.name || 'Hotel Concierge Admin',
        phone: '',
        role: 'admin',
      };
      next();
      return;
    }

    const user = await dbRepo.findUserById(decoded.sub);
    if (!user) {
      res.status(401).json({ error: 'Account session is no longer valid.' });
      return;
    }

    req.user = {
      id: user.id,
      email: user.email,
      name: user.name,
      phone: user.phone,
      role: user.role,
    };
    next();
  } catch {
    res.status(401).json({ error: 'Your session has expired. Please sign in again.' });
  }
}

export function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.user || req.user.role !== 'admin') {
    res.status(403).json({ error: 'Administrator privileges required.' });
    return;
  }
  next();
}
