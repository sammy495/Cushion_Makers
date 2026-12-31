import { Router } from 'express';
import { createInventoryItem, listInventory, updateInventoryItem } from '../controllers/inventory.controller';
import { requireAuth, requireRole } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { idParams, inventoryBody, inventoryUpdate } from '../validators/schemas';

const router = Router();
const admin = [requireAuth, requireRole('ADMIN')];

router.get('/', ...admin, listInventory);
router.post('/', ...admin, validate(inventoryBody), createInventoryItem);
router.put('/:id', ...admin, validate(idParams, 'params'), validate(inventoryUpdate), updateInventoryItem);
export default router;
