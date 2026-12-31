import { Router } from 'express';
import { inventory, overview, products, profit, revenue } from '../controllers/analytics.controller';
import { requireAuth, requireRole } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { rangeQuery } from '../validators/schemas';

const router = Router();
const admin = [requireAuth, requireRole('ADMIN'), validate(rangeQuery, 'query')];

router.get('/overview', ...admin, overview);
router.get('/revenue', ...admin, revenue);
router.get('/profit', ...admin, profit);
router.get('/products', ...admin, products);
router.get('/inventory', ...admin, inventory);
export default router;
