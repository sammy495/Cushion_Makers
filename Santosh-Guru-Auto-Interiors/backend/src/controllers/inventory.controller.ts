import { Request, Response } from 'express';
import { prisma } from '../config/prisma';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';
import { serialize } from '../utils/serialize';
import { InventoryBody, InventoryUpdate } from '../validators/schemas';

export const listInventory = asyncHandler(async (_req: Request, res: Response) => {
  const items = await prisma.inventoryItem.findMany({ orderBy: { name: 'asc' } });
  res.json(serialize(items.map((i) => ({ ...i, lowStock: Number(i.currentStock) <= Number(i.reorderLevel) }))));
});

export const createInventoryItem = asyncHandler(async (req: Request, res: Response) => {
  const body = req.body as InventoryBody;
  const item = await prisma.$transaction(async (tx) => {
    const created = await tx.inventoryItem.create({ data: body });
    if (body.currentStock > 0) {
      await tx.inventoryTransaction.create({
        data: { inventoryItemId: created.id, type: 'IN', quantity: body.currentStock, reason: 'Opening stock' },
      });
    }
    return created;
  });
  res.status(201).json(serialize(item));
});

/** Editing currentStock is recorded as an IN/OUT adjustment so the audit trail stays complete. */
export const updateInventoryItem = asyncHandler(async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const body = req.body as InventoryUpdate;
  const item = await prisma.$transaction(async (tx) => {
    const existing = await tx.inventoryItem.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'Inventory item not found');
    const updated = await tx.inventoryItem.update({ where: { id }, data: body });
    if (body.currentStock !== undefined) {
      const diff = body.currentStock - Number(existing.currentStock);
      if (diff !== 0) {
        await tx.inventoryTransaction.create({
          data: { inventoryItemId: id, type: diff > 0 ? 'IN' : 'OUT', quantity: Math.abs(diff), reason: 'Manual stock adjustment' },
        });
      }
    }
    return updated;
  });
  res.json(serialize(item));
});
