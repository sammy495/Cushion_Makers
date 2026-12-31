import { Prisma } from '@prisma/client';
import { AppError } from '../utils/AppError';

/**
 * Deducts material stock for every line of a completed order.
 * Runs inside the caller's transaction: if any item is short, nothing is changed.
 * Consumption = quantityPerUnit × quantity × (1 + wastagePct/100).
 */
export async function consumeMaterialsForOrder(
  tx: Prisma.TransactionClient,
  orderId: number,
  quotationId: number,
): Promise<void> {
  const items = await tx.quotationItem.findMany({
    where: { quotationId },
    include: { product: { include: { materials: true } } },
  });

  const need = new Map<number, Prisma.Decimal>();
  for (const item of items) {
    const wastageFactor = new Prisma.Decimal(1).plus(new Prisma.Decimal(item.product.wastagePct).div(100));
    for (const m of item.product.materials) {
      const qty = new Prisma.Decimal(m.quantityPerUnit).mul(item.quantity).mul(wastageFactor);
      need.set(m.inventoryItemId, (need.get(m.inventoryItemId) ?? new Prisma.Decimal(0)).plus(qty));
    }
  }

  for (const [inventoryItemId, raw] of need) {
    const qty = raw.toDecimalPlaces(2, Prisma.Decimal.ROUND_UP);
    const item = await tx.inventoryItem.findUnique({ where: { id: inventoryItemId } });
    if (!item) throw new AppError(409, `Inventory item ${inventoryItemId} no longer exists`);
    if (new Prisma.Decimal(item.currentStock).lessThan(qty)) {
      throw new AppError(409, `Insufficient stock for ${item.name}: need ${qty.toString()} ${item.unit}, available ${item.currentStock.toString()} ${item.unit}`);
    }
    await tx.inventoryItem.update({
      where: { id: inventoryItemId },
      data: { currentStock: { decrement: qty } },
    });
    await tx.inventoryTransaction.create({
      data: { inventoryItemId, type: 'OUT', quantity: qty, reason: 'Order consumption', orderId },
    });
  }
}
