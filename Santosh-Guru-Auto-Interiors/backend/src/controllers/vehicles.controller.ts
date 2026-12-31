import { Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';
import { serialize } from '../utils/serialize';
import { VehicleBody, VehicleUpdate } from '../validators/schemas';

const vehicleInclude = { category: true } as const;

export const listVehicles = asyncHandler(async (req: Request, res: Response) => {
  const admin = req.query.scope === 'admin';
  if (admin && req.user?.role !== 'ADMIN') throw new AppError(403, 'Admin access required');
  const vehicles = await prisma.vehicle.findMany({
    where: admin ? {} : { isActive: true },
    include: vehicleInclude,
    orderBy: [{ categoryId: 'asc' }, { nameEn: 'asc' }],
  });
  res.json(serialize(vehicles));
});

export const getVehicle = asyncHandler(async (req: Request, res: Response) => {
  const vehicle = await prisma.vehicle.findUnique({
    where: { id: Number(req.params.id) },
    include: { category: true, products: { include: { product: { select: { id: true, sku: true, nameEn: true, nameMr: true, isActive: true } } } } },
  });
  if (!vehicle || (!vehicle.isActive && req.user?.role !== 'ADMIN')) throw new AppError(404, 'Vehicle not found');
  res.json(serialize(vehicle));
});

export const createVehicle = asyncHandler(async (req: Request, res: Response) => {
  const body = req.body as VehicleBody;
  const vehicle = await prisma.vehicle.create({ data: body, include: vehicleInclude });
  res.status(201).json(serialize(vehicle));
});

export const updateVehicle = asyncHandler(async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const body = req.body as VehicleUpdate;
  const existing = await prisma.vehicle.findUnique({ where: { id } });
  if (!existing) throw new AppError(404, 'Vehicle not found');
  const vehicle = await prisma.vehicle.update({ where: { id }, data: body as Prisma.VehicleUncheckedUpdateInput, include: vehicleInclude });
  res.json(serialize(vehicle));
});

/** Vehicles that already appear in quotations are disabled instead of deleted, to keep history intact. */
export const deleteVehicle = asyncHandler(async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const existing = await prisma.vehicle.findUnique({ where: { id } });
  if (!existing) throw new AppError(404, 'Vehicle not found');
  const used = await prisma.quotation.count({ where: { vehicleId: id } });
  if (used > 0) {
    await prisma.vehicle.update({ where: { id }, data: { isActive: false } });
    return res.json({ deleted: false, deactivated: true, message: 'Vehicle has past quotations, so it was disabled instead of deleted' });
  }
  await prisma.vehicle.delete({ where: { id } });
  res.json({ deleted: true });
});
