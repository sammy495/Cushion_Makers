import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';

/**
 * Business metrics. Definitions (documented in docs/business-analysis.md):
 *  - Revenue          = sum of quotation subtotals (fixed-price lines) of COMPLETED orders
 *  - Gross profit     = Σ (lineTotal − materialCost − labourCost) over fixed-price lines
 *  - Net profit       = gross profit − recorded business expenses in the same period
 *  - Margin %         = gross profit ÷ revenue × 100
 *  - Pending udhaar   = revenue of COMPLETED UDHAAR orders not yet PAID
 */

export function parseRange(from?: Date, to?: Date): { start: Date; end: Date } {
  const end = to ?? new Date();
  const start = from ?? new Date(end.getTime() - 30 * 24 * 60 * 60 * 1000);
  return { start, end };
}

type CompletedOrder = Prisma.OrderGetPayload<{
  include: { quotation: { include: { items: { include: { product: { select: { nameEn: true; sku: true } } } } } } };
}>;

function lineGross(item: { lineTotal: Prisma.Decimal; materialCost: Prisma.Decimal; labourCost: Prisma.Decimal; isEstimate: boolean }) {
  if (item.isEstimate) return 0;
  return Number(item.lineTotal) - Number(item.materialCost) - Number(item.labourCost);
}

async function completedOrders(start: Date, end: Date): Promise<CompletedOrder[]> {
  return prisma.order.findMany({
    where: { status: 'COMPLETED', completedAt: { gte: start, lte: end } },
    include: { quotation: { include: { items: { include: { product: { select: { nameEn: true, sku: true } } } } } } },
  });
}

export async function overview(start: Date, end: Date) {
  const completed = await completedOrders(start, end);
  const revenue = completed.reduce((s, o) => s + Number(o.quotation.subtotal), 0);
  const gross = completed.reduce((s, o) => s + o.quotation.items.reduce((a, i) => a + lineGross(i), 0), 0);
  const expenses = await prisma.businessExpense.aggregate({
    where: { expenseDate: { gte: start, lte: end } },
    _sum: { amount: true },
  });
  const expenseTotal = Number(expenses._sum.amount ?? 0);

  const [totalOrders, openOrders, lowStockItems, udhaarPending, pipeline] = await Promise.all([
    prisma.order.count({ where: { createdAt: { gte: start, lte: end } } }),
    prisma.order.count({ where: { status: { in: ['QUOTED', 'IN_PROGRESS'] }, createdAt: { gte: start, lte: end } } }),
    prisma.inventoryItem.findMany(),
    prisma.order.findMany({
      where: { status: 'COMPLETED', paymentMode: 'UDHAAR', paymentStatus: 'PENDING' },
      include: { quotation: { select: { subtotal: true } } },
    }),
    prisma.order.findMany({
      where: { status: { in: ['QUOTED', 'IN_PROGRESS'] } },
      include: { quotation: { select: { subtotal: true } } },
    }),
  ]);

  return {
    period: { start: start.toISOString(), end: end.toISOString() },
    revenue,
    grossProfit: gross,
    expenses: expenseTotal,
    netProfit: gross - expenseTotal,
    avgMarginPct: revenue > 0 ? Math.round((gross / revenue) * 10000) / 100 : 0,
    totalOrders,
    completedOrders: completed.length,
    pendingOrders: openOrders,
    pendingQuotedValue: pipeline.reduce((s, o) => s + Number(o.quotation.subtotal), 0),
    pendingUdhaar: udhaarPending.reduce((s, o) => s + Number(o.quotation.subtotal), 0),
    lowStockCount: lowStockItems.filter((i) => Number(i.currentStock) <= Number(i.reorderLevel)).length,
  };
}

export async function series(start: Date, end: Date, groupBy: 'day' | 'month') {
  const completed = await completedOrders(start, end);
  const buckets = new Map<string, { period: string; revenue: number; grossProfit: number; orders: number }>();
  for (const o of completed) {
    const key = o.completedAt!.toISOString().slice(0, groupBy === 'day' ? 10 : 7);
    const b = buckets.get(key) ?? { period: key, revenue: 0, grossProfit: 0, orders: 0 };
    b.revenue += Number(o.quotation.subtotal);
    b.grossProfit += o.quotation.items.reduce((a, i) => a + lineGross(i), 0);
    b.orders += 1;
    buckets.set(key, b);
  }
  return [...buckets.values()].sort((a, b) => a.period.localeCompare(b.period));
}

export async function productSales(start: Date, end: Date) {
  const completed = await completedOrders(start, end);
  const map = new Map<number, { productId: number; sku: string; name: string; quantity: number; revenue: number; grossProfit: number }>();
  for (const o of completed) {
    for (const i of o.quotation.items) {
      const row = map.get(i.productId) ?? {
        productId: i.productId,
        sku: i.product.sku,
        name: i.product.nameEn,
        quantity: 0,
        revenue: 0,
        grossProfit: 0,
      };
      row.quantity += i.quantity;
      row.revenue += i.isEstimate ? 0 : Number(i.lineTotal);
      row.grossProfit += lineGross(i);
      map.set(i.productId, row);
    }
  }
  return [...map.values()].sort((a, b) => b.revenue - a.revenue);
}

export async function inventoryUsage(start: Date, end: Date) {
  const [items, usage] = await Promise.all([
    prisma.inventoryItem.findMany({ orderBy: { name: 'asc' } }),
    prisma.inventoryTransaction.groupBy({
      by: ['inventoryItemId'],
      where: { type: 'OUT', createdAt: { gte: start, lte: end } },
      _sum: { quantity: true },
    }),
  ]);
  const usedBy = new Map(usage.map((u) => [u.inventoryItemId, Number(u._sum.quantity ?? 0)]));
  return items.map((i) => ({
    id: i.id,
    name: i.name,
    unit: i.unit,
    currentStock: Number(i.currentStock),
    reorderLevel: Number(i.reorderLevel),
    usedInPeriod: usedBy.get(i.id) ?? 0,
    lowStock: Number(i.currentStock) <= Number(i.reorderLevel),
  }));
}
