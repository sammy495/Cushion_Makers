import { prisma } from '../config/prisma';

export const SETTING_KEYS = [
  'businessName',
  'phone',
  'whatsapp',
  'address',
  'openingHours',
  'businessDescription',
  'logoPath',
  'ownersPhotoPath',
  'socialLinks',
  'pricesVisible',
] as const;

export async function getSettings(): Promise<Record<string, string>> {
  const rows = await prisma.siteSetting.findMany();
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}

/** Public prices are hidden unless the owner explicitly switches them on. */
export async function pricesVisible(): Promise<boolean> {
  const row = await prisma.siteSetting.findUnique({ where: { key: 'pricesVisible' } });
  return row?.value === 'true';
}
