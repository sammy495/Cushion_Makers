import { Prisma } from '@prisma/client';

/**
 * Converts Prisma Decimal values to JSON numbers and Dates to ISO strings,
 * recursively. Money and quantities leave the API as plain numbers.
 */
export function serialize<T>(value: T): unknown {
  if (value === null || value === undefined) return value;
  if (value instanceof Prisma.Decimal) return Number(value.toString());
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map((v) => serialize(v));
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) out[k] = serialize(v);
    return out;
  }
  return value;
}
