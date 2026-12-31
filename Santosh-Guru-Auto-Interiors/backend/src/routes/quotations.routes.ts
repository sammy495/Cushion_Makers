import { Router } from 'express';
import { createQuotation, getQuotation, listQuotations } from '../controllers/quotations.controller';
import { requireAuth, requireRole } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { idParams, quotationBody } from '../validators/schemas';

const router = Router();
const admin = [requireAuth, requireRole('ADMIN')];

router.post('/', validate(quotationBody), createQuotation);
router.get('/', ...admin, listQuotations);
router.get('/:id', ...admin, validate(idParams, 'params'), getQuotation);
export default router;
