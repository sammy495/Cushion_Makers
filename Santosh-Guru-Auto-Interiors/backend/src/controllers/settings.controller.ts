import { Request, Response } from 'express';
import { prisma } from '../config/prisma';
import { getSettings, SETTING_KEYS } from '../services/settings.service';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';
import { serialize } from '../utils/serialize';

export const readSettings = asyncHandler(async (_req: Request, res: Response) => {
  res.json(serialize(await getSettings()));
});

/** Only whitelisted keys can be written; unknown keys are rejected rather than silently stored. */
export const writeSettings = asyncHandler(async (req: Request, res: Response) => {
  const body = req.body as Record<string, string>;
  const unknown = Object.keys(body).filter((k) => !(SETTING_KEYS as readonly string[]).includes(k));
  if (unknown.length) throw new AppError(422, 'Unknown setting keys', { keys: unknown });
  await prisma.$transaction(
    Object.entries(body).map(([key, value]) =>
      prisma.siteSetting.upsert({ where: { key }, update: { value }, create: { key, value } }),
    ),
  );
  res.json(serialize(await getSettings()));
});
