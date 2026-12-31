import { Router } from 'express';
import { listCategories, listInventoryItems } from '../controllers/catalog.controller';
import { requireAuth, requireRole } from '../middleware/auth';

const router = Router();
router.get('/categories', listCategories);
router.get('/inventory-options', requireAuth, requireRole('ADMIN'), listInventoryItems);
export default router;
