import { Request, Response } from 'express';
import { prisma } from '../config/prisma';
import { asyncHandler } from '../utils/asyncHandler';
import { serialize } from '../utils/serialize';
import { ExpenseBody } from '../validators/schemas';

export const listExpenses = asyncHandler(async (_req: Request, res: Response) => {
  const expenses = await prisma.businessExpense.findMany({ orderBy: { expenseDate: 'desc' }, take: 300 });
  res.json(serialize(expenses));
});

export const createExpense = asyncHandler(async (req: Request, res: Response) => {
  const body = req.body as ExpenseBody;
  const expense = await prisma.businessExpense.create({ data: { ...body, description: body.description ?? null } });
  res.status(201).json(serialize(expense));
});
