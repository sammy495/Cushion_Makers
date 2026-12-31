import { Request, Response } from 'express';
import * as analytics from '../services/analytics.service';
import { asyncHandler } from '../utils/asyncHandler';
import { serialize } from '../utils/serialize';
import { RangeQuery } from '../validators/schemas';

const range = (req: Request) => {
  const q = req.query as unknown as RangeQuery;
  return { ...analytics.parseRange(q.from, q.to), groupBy: q.groupBy };
};

export const overview = asyncHandler(async (req: Request, res: Response) => {
  const { start, end } = range(req);
  res.json(serialize(await analytics.overview(start, end)));
});

export const revenue = asyncHandler(async (req: Request, res: Response) => {
  const { start, end, groupBy } = range(req);
  const rows = await analytics.series(start, end, groupBy);
  res.json(serialize(rows.map((r) => ({ period: r.period, revenue: r.revenue, orders: r.orders }))));
});

export const profit = asyncHandler(async (req: Request, res: Response) => {
  const { start, end, groupBy } = range(req);
  const rows = await analytics.series(start, end, groupBy);
  res.json(serialize(rows.map((r) => ({ period: r.period, grossProfit: r.grossProfit, marginPct: r.revenue ? Math.round((r.grossProfit / r.revenue) * 10000) / 100 : 0 }))));
});

export const products = asyncHandler(async (req: Request, res: Response) => {
  const { start, end } = range(req);
  res.json(serialize(await analytics.productSales(start, end)));
});

export const inventory = asyncHandler(async (req: Request, res: Response) => {
  const { start, end } = range(req);
  res.json(serialize(await analytics.inventoryUsage(start, end)));
});
