import bcrypt from 'bcryptjs';
import { Request, Response } from 'express';
import { prisma } from '../config/prisma';
import { signToken } from '../middleware/auth';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';
import { loginBody } from '../validators/schemas';

export const login = asyncHandler(async (req: Request, res: Response) => {
  const body = req.body as { email: string; password: string };
  const user = await prisma.user.findUnique({ where: { email: body.email.toLowerCase() } });
  // Same message for unknown email and wrong password, to avoid account enumeration.
  const valid = user ? await bcrypt.compare(body.password, user.passwordHash) : false;
  if (!user || !valid) throw new AppError(401, 'Invalid email or password');

  const token = signToken({ id: user.id, email: user.email, role: user.role });
  res.json({
    token,
    user: { id: user.id, email: user.email, name: user.name, role: user.role },
  });
});

/** JWTs are stateless: the browser discards its token. Kept as an endpoint for a consistent API. */
export const logout = (_req: Request, res: Response) => {
  res.json({ ok: true, message: 'Discard the token on the client' });
};

export const me = asyncHandler(async (req: Request, res: Response) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user!.id },
    select: { id: true, email: true, name: true, role: true },
  });
  if (!user) throw new AppError(401, 'Account no longer exists');
  res.json({ user });
});

export const authSchemas = { loginBody };
