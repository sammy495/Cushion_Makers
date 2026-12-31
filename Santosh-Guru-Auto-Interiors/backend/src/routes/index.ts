import { Router } from 'express';
import authRoutes from './auth.routes';
import catalogRoutes from './catalog.routes';
import vehiclesRoutes from './vehicles.routes';
import productsRoutes from './products.routes';
import quotationsRoutes from './quotations.routes';
import ordersRoutes from './orders.routes';
import inventoryRoutes from './inventory.routes';
import analyticsRoutes from './analytics.routes';
import settingsRoutes from './settings.routes';
import expensesRoutes from './expenses.routes';
import uploadsRoutes from './uploads.routes';
import { prisma } from '../config/prisma';

/** Every API endpoint is mounted under /api. See docs/api-documentation.md. */
export const apiRouter = Router();

apiRouter.get('/health', async (_req, res) => {
  await prisma.$queryRaw`SELECT 1`;
  res.json({ status: 'ok', database: 'connected', time: new Date().toISOString() });
});

apiRouter.use('/auth', authRoutes);
apiRouter.use('/', catalogRoutes);
apiRouter.use('/vehicles', vehiclesRoutes);
apiRouter.use('/products', productsRoutes);
apiRouter.use('/quotations', quotationsRoutes);
apiRouter.use('/orders', ordersRoutes);
apiRouter.use('/inventory', inventoryRoutes);
apiRouter.use('/analytics', analyticsRoutes);
apiRouter.use('/settings', settingsRoutes);
apiRouter.use('/expenses', expensesRoutes);
apiRouter.use('/uploads', uploadsRoutes);
