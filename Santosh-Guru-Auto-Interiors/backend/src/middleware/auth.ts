import jwt from 'jsonwebtoken';
import { RequestHandler } from 'express';
import { env } from '../config/env';
import { AppError } from '../utils/AppError';

export type Role = 'ADMIN' | 'STAFF';

interface TokenPayload {
  sub: string;
  email: string;
  role: Role;
}

/** Requires a valid Bearer token. Sets req.user. */
export const requireAuth: RequestHandler = (req, _res, next) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return next(new AppError(401, 'Authentication required'));
  }
  try {
    const payload = jwt.verify(header.slice(7), env.JWT_SECRET) as TokenPayload;
    req.user = { id: Number(payload.sub), email: payload.email, role: payload.role };
    return next();
  } catch {
    return next(new AppError(401, 'Invalid or expired session. Please log in again.'));
  }
};

/** Requires one of the given roles. Must be used after requireAuth. */
export const requireRole =
  (...roles: Role[]): RequestHandler =>
  (req, _res, next) => {
    if (!req.user) return next(new AppError(401, 'Authentication required'));
    if (!roles.includes(req.user.role)) return next(new AppError(403, 'Insufficient permissions'));
    return next();
  };

/** Attaches req.user when a valid token is present; never rejects. */
export const optionalAuth: RequestHandler = (req, _res, next) => {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    try {
      const payload = jwt.verify(header.slice(7), env.JWT_SECRET) as TokenPayload;
      req.user = { id: Number(payload.sub), email: payload.email, role: payload.role };
    } catch {
      /* ignore invalid token on public routes */
    }
  }
  next();
};

export function signToken(user: { id: number; email: string; role: Role }): string {
  return jwt.sign({ sub: String(user.id), email: user.email, role: user.role }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });
}
