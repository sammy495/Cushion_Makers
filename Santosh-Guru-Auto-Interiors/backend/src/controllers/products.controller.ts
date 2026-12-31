import { Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { pricesVisible } from '../services/settings.service';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';
import { serialize } from '../utils/serialize';
import { ProductBody, ProductQuery, ProductUpdate } from '../validators/schemas';

const productInclude = {
  category: true,
  vehicles: { include: { vehicle: { select: { id: true, nameEn: true, nameMr: true, slug: true } } } },
  grades: { orderBy: { id: 'asc' as const } },
  materials: { include: { inventoryItem: { select: { id: true, name: true, unit: true } } } },
} satisfies Prisma.ProductInclude;

const sortOrder = (sort: ProductQuery['sort']): Prisma.ProductOrderByWithRelationInput => {
  switch (sort) {
    case 'price_asc': return { sellingPrice: 'asc' };
    case 'price_desc': return { sellingPrice: 'desc' };
    case 'name': return { nameEn: 'asc' };
    default: return { createdAt: 'desc' };
  }
};

/**
 * Public listing (active products only, prices hidden unless the owner enabled them).
 * Admin listing (?scope=admin) includes inactive products and always shows prices.
 */
export const listProducts = asyncHandler(async (req: Request, res: Response) => {
  const q = req.query as unknown as ProductQuery;
  const admin = q.scope === 'admin';
  if (admin && req.user?.role !== 'ADMIN') throw new AppError(403, 'Admin access required');

  const where: Prisma.ProductWhereInput = admin ? {} : { isActive: true };
  if (q.q) {
    where.OR = [
      { nameEn: { contains: q.q, mode: 'insensitive' } },
      { nameMr: { contains: q.q } },
      { sku: { contains: q.q, mode: 'insensitive' } },
      { description: { contains: q.q, mode: 'insensitive' } },
    ];
  }
  if (q.categoryCode) where.category = { code: q.categoryCode };
  if (q.vehicleId) where.vehicles = { some: { vehicleId: q.vehicleId } };
  if (q.inStock === 'true') where.isInStock = true;
  if (q.minPrice !== undefined || q.maxPrice !== undefined) {
    where.sellingPrice = { gte: q.minPrice, lte: q.maxPrice };
  }

  const [total, products, showPrices] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      include: productInclude,
      orderBy: sortOrder(q.sort),
      skip: (q.page - 1) * q.pageSize,
      take: q.pageSize,
    }),
    admin ? Promise.resolve(true) : pricesVisible(),
  ]);

  const items = products.map((p) => ({
    ...p,
    sellingPrice: showPrices ? p.sellingPrice : null,
    priceVisible: showPrices && p.sellingPrice !== null,
  }));
  res.json(serialize({ items, total, page: q.page, pageSize: q.pageSize }));
});

export const getProduct = asyncHandler(async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const admin = req.user?.role === 'ADMIN';
  const product = await prisma.product.findUnique({ where: { id }, include: productInclude });
  if (!product || (!product.isActive && !admin)) throw new AppError(404, 'Product not found');
  const showPrices = admin || (await pricesVisible());
  res.json(serialize({ ...product, sellingPrice: showPrices ? product.sellingPrice : null, priceVisible: showPrices && product.sellingPrice !== null }));
});

export const createProduct = asyncHandler(async (req: Request, res: Response) => {
  const b = req.body as ProductBody;
  const product = await prisma.$transaction(async (tx) => {
    const created = await tx.product.create({
      data: {
        sku: b.sku,
        categoryId: b.categoryId,
        nameEn: b.nameEn,
        nameMr: b.nameMr,
        description: b.description ?? null,
        imagePath: b.imagePath ?? null,
        pricingTier: b.pricingTier ?? 'FIXED',
        sellingPrice: b.sellingPrice ?? null,
        rawMaterialCost: b.rawMaterialCost ?? 0,
        labourCost: b.labourCost ?? 0,
        wastagePct: b.wastagePct ?? 0,
        isInStock: b.isInStock ?? true,
        isActive: b.isActive ?? true,
      },
    });
    if (b.vehicleIds?.length) {
      await tx.productVehicle.createMany({ data: b.vehicleIds.map((vehicleId) => ({ productId: created.id, vehicleId })), skipDuplicates: true });
    }
    if (b.grades?.length) {
      await tx.materialGrade.createMany({ data: b.grades.map((g) => ({ ...g, productId: created.id })) });
    }
    if (b.materials?.length) {
      await tx.productMaterial.createMany({
        data: b.materials.map((m) => ({ productId: created.id, inventoryItemId: m.inventoryItemId, quantityPerUnit: m.quantityPerUnit })),
      });
    }
    return created;
  });
  const full = await prisma.product.findUnique({ where: { id: product.id }, include: productInclude });
  res.status(201).json(serialize(full));
});

export const updateProduct = asyncHandler(async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const b = req.body as ProductUpdate;
  const existing = await prisma.product.findUnique({ where: { id } });
  if (!existing) throw new AppError(404, 'Product not found');

  await prisma.$transaction(async (tx) => {
    const scalar: Prisma.ProductUncheckedUpdateInput = {};
    const scalarKeys = ['sku', 'categoryId', 'nameEn', 'nameMr', 'description', 'imagePath', 'pricingTier', 'sellingPrice',
      'rawMaterialCost', 'labourCost', 'wastagePct', 'isInStock', 'isActive'] as const;
    for (const key of scalarKeys) {
      if (b[key] !== undefined) (scalar as Record<string, unknown>)[key] = b[key];
    }
    await tx.product.update({ where: { id }, data: scalar });

    // Relations are replaced as a whole when the client sends them.
    if (b.vehicleIds !== undefined) {
      await tx.productVehicle.deleteMany({ where: { productId: id } });
      if (b.vehicleIds.length) await tx.productVehicle.createMany({ data: b.vehicleIds.map((vehicleId) => ({ productId: id, vehicleId })), skipDuplicates: true });
    }
    if (b.grades !== undefined) {
      await tx.materialGrade.deleteMany({ where: { productId: id } });
      if (b.grades.length) await tx.materialGrade.createMany({ data: b.grades.map((g) => ({ ...g, productId: id })) });
    }
    if (b.materials !== undefined) {
      await tx.productMaterial.deleteMany({ where: { productId: id } });
      if (b.materials.length) {
        await tx.productMaterial.createMany({ data: b.materials.map((m) => ({ productId: id, inventoryItemId: m.inventoryItemId, quantityPerUnit: m.quantityPerUnit })) });
      }
    }
  });

  const full = await prisma.product.findUnique({ where: { id }, include: productInclude });
  res.json(serialize(full));
});

/** Products used in past quotations are disabled instead of deleted, so history stays correct. */
export const deleteProduct = asyncHandler(async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const existing = await prisma.product.findUnique({ where: { id } });
  if (!existing) throw new AppError(404, 'Product not found');
  const used = await prisma.quotationItem.count({ where: { productId: id } });
  if (used > 0) {
    await prisma.product.update({ where: { id }, data: { isActive: false } });
    return res.json({ deleted: false, deactivated: true, message: 'Product has past quotations, so it was disabled instead of deleted' });
  }
  await prisma.product.delete({ where: { id } });
  res.json({ deleted: true });
});
