import { Request, Response } from 'express';
import { prisma } from '../config/prisma';
import { asyncHandler } from '../utils/asyncHandler';
import { serialize } from '../utils/serialize';

/** Reference data used by menus and forms: vehicle and product categories. */
export const listCategories = asyncHandler(async (_req: Request, res: Response) => {
  const [vehicleCategories, productCategories] = await Promise.all([
    prisma.vehicleCategory.findMany({ orderBy: { sortOrder: 'asc' } }),
    prisma.productCategory.findMany({ orderBy: { id: 'asc' } }),
  ]);
  res.json(serialize({ vehicleCategories, productCategories }));
});

export const listInventoryItems = asyncHandler(async (_req: Request, res: Response) => {
  const items = await prisma.inventoryItem.findMany({ select: { id: true, name: true, unit: true }, orderBy: { name: 'asc' } });
  res.json(serialize(items));
});
