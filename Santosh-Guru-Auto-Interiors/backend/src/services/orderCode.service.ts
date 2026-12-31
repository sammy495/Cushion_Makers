import { Prisma } from '@prisma/client';
import { randomInt } from 'crypto';

/** Allocates a 4-digit order code that is not used by any existing order. */
export async function generateOrderCode(tx: Prisma.TransactionClient): Promise<string> {
  for (let attempt = 0; attempt < 50; attempt++) {
    const code = String(randomInt(1000, 10000));
    const taken = await tx.order.findUnique({ where: { orderCode: code }, select: { id: true } });
    if (!taken) return code;
  }
  throw new Error('Could not allocate a unique order code');
}
