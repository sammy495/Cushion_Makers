import { Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { generateOrderCode } from '../services/orderCode.service';
import { priceLine, resolveGrade } from '../services/pricing.service';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';
import { serialize } from '../utils/serialize';
import { QuotationBody } from '../validators/schemas';

const quotationInclude = {
  items: { include: { product: { select: { id: true, sku: true, nameEn: true, nameMr: true } }, grade: { select: { id: true, name: true } } } },
  vehicle: { select: { id: true, nameEn: true, nameMr: true } },
  order: true,
} satisfies Prisma.QuotationInclude;

/**
 * Public quotation request. The server:
 *  1. checks the vehicle and every product are active and compatible,
 *  2. prices every line from admin data (never from the browser),
 *  3. stores the quotation, its lines, the customer and a unique 4-digit order code in one transaction.
 */
export const createQuotation = asyncHandler(async (req: Request, res: Response) => {
  const body = req.body as QuotationBody;

  const vehicle = await prisma.vehicle.findFirst({ where: { id: body.vehicleId, isActive: true } });
  if (!vehicle) throw new AppError(404, 'Vehicle not found or not available');

  const productIds = [...new Set(body.items.map((i) => i.productId))];
  const products = await prisma.product.findMany({
    where: { id: { in: productIds }, isActive: true },
    include: { vehicles: true, grades: true },
  });
  if (products.length !== productIds.length) throw new AppError(404, 'One or more products are not available');

  const incompatible = products.filter((p) => !p.vehicles.some((v) => v.vehicleId === vehicle.id)).map((p) => p.sku);
  if (incompatible.length) {
    throw new AppError(422, 'Some products are not compatible with the selected vehicle', { skus: incompatible });
  }

  const lines = body.items.map((item) => {
    const product = products.find((p) => p.id === item.productId)!;
    const grade = resolveGrade(product.grades, item.gradeId ?? null, product.sku);
    const priced = priceLine(product, grade, item.quantity);
    return { productId: product.id, gradeId: grade?.id ?? null, quantity: item.quantity, ...priced };
  });

  const subtotal = lines.filter((l) => !l.isEstimate).reduce((sum, l) => sum.plus(l.lineTotal), new Prisma.Decimal(0));
  const hasEstimateItems = lines.some((l) => l.isEstimate);

  const created = await prisma.$transaction(async (tx) => {
    let customerId: number | null = null;
    if (body.customerPhone) {
      const customer = await tx.customer.upsert({
        where: { phone: body.customerPhone },
        update: { name: body.customerName },
        create: { name: body.customerName, phone: body.customerPhone },
      });
      customerId = customer.id;
    }
    const quotation = await tx.quotation.create({
      data: {
        customerId,
        customerName: body.customerName,
        customerPhone: body.customerPhone ?? null,
        vehicleId: vehicle.id,
        notes: body.notes ?? null,
        subtotal,
        hasEstimateItems,
        items: {
          create: lines.map((l) => ({
            productId: l.productId,
            gradeId: l.gradeId,
            quantity: l.quantity,
            unitPrice: l.unitPrice,
            lineTotal: l.lineTotal,
            materialCost: l.materialCost,
            labourCost: l.labourCost,
            isEstimate: l.isEstimate,
          })),
        },
      },
    });
    const orderCode = await generateOrderCode(tx);
    await tx.order.create({ data: { orderCode, quotationId: quotation.id } });
    return tx.quotation.findUnique({ where: { id: quotation.id }, include: quotationInclude });
  });

  res.status(201).json(serialize(created));
});

export const listQuotations = asyncHandler(async (_req: Request, res: Response) => {
  const quotations = await prisma.quotation.findMany({
    orderBy: { createdAt: 'desc' },
    take: 200,
    include: { vehicle: { select: { nameEn: true, nameMr: true } }, order: { select: { orderCode: true, status: true, paymentStatus: true } } },
  });
  res.json(serialize(quotations));
});

export const getQuotation = asyncHandler(async (req: Request, res: Response) => {
  const quotation = await prisma.quotation.findUnique({ where: { id: Number(req.params.id) }, include: quotationInclude });
  if (!quotation) throw new AppError(404, 'Quotation not found');
  res.json(serialize(quotation));
});
