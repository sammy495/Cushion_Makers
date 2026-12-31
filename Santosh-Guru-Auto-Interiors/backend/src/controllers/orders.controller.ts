import { Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { consumeMaterialsForOrder } from '../services/inventory.service';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';
import { serialize } from '../utils/serialize';
import { OrderStatusBody, PaymentBody } from '../validators/schemas';

const orderInclude = {
  quotation: {
    include: {
      items: { include: { product: { select: { sku: true, nameEn: true, nameMr: true } }, grade: { select: { name: true } } } },
      vehicle: { select: { nameEn: true, nameMr: true } },
    },
  },
} satisfies Prisma.OrderInclude;

export const listOrders = asyncHandler(async (req: Request, res: Response) => {
  const { status, paymentStatus, page, pageSize } = req.query as unknown as {
    status?: 'QUOTED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
    paymentStatus?: 'PENDING' | 'PAID';
    page: number;
    pageSize: number;
  };
  const where: Prisma.OrderWhereInput = {};
  if (status) where.status = status;
  if (paymentStatus) where.paymentStatus = paymentStatus;
  const [total, orders] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.findMany({
      where,
      include: orderInclude,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);
  res.json(serialize({ items: orders, total, page, pageSize }));
});

/** POS lookup by the 4-digit code shown to the customer. */
export const getOrderByCode = asyncHandler(async (req: Request, res: Response) => {
  const order = await prisma.order.findUnique({ where: { orderCode: String(req.params.code) }, include: orderInclude });
  if (!order) throw new AppError(404, 'No order with this code');
  res.json(serialize(order));
});

/**
 * Status change. Completing an order is one database transaction:
 * the order is marked COMPLETED, payment is recorded and material stock is deducted.
 * If any material is short, the whole transaction is rolled back.
 */
export const updateOrderStatus = asyncHandler(async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const body = req.body as OrderStatusBody;

  const updated = await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id }, include: { quotation: true } });
    if (!order) throw new AppError(404, 'Order not found');
    if (order.status === 'COMPLETED' || order.status === 'CANCELLED') {
      throw new AppError(409, `Order is already ${order.status.toLowerCase()} and cannot change`);
    }

    if (body.status === 'COMPLETED') {
      if (!body.paymentMode) throw new AppError(422, 'paymentMode (CASH, UPI or UDHAAR) is required to complete an order');
      await consumeMaterialsForOrder(tx, order.id, order.quotationId);
      const paid = body.paymentMode !== 'UDHAAR';
      return tx.order.update({
        where: { id },
        data: {
          status: 'COMPLETED',
          completedAt: new Date(),
          paymentMode: body.paymentMode,
          paymentStatus: paid ? 'PAID' : 'PENDING',
          amountPaid: paid ? order.quotation.subtotal : 0,
        },
      });
    }

    return tx.order.update({ where: { id }, data: { status: body.status } });
  });

  res.json(serialize(updated));
});

/** Records payment for a completed order, e.g. when an Udhaar customer repays. */
export const updatePayment = asyncHandler(async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const body = req.body as PaymentBody;

  const updated = await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id }, include: { quotation: true } });
    if (!order) throw new AppError(404, 'Order not found');
    if (order.status !== 'COMPLETED') throw new AppError(409, 'Payments can be recorded only after the order is completed');
    const paid = body.paymentStatus === 'PAID';
    return tx.order.update({
      where: { id },
      data: {
        paymentStatus: body.paymentStatus,
        paymentMode: body.paymentMode ?? order.paymentMode,
        amountPaid: paid ? order.quotation.subtotal : 0,
      },
    });
  });

  res.json(serialize(updated));
});
