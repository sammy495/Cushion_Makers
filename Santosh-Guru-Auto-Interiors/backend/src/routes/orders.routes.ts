import { Router } from 'express';
import { getOrderByCode, listOrders, updateOrderStatus, updatePayment } from '../controllers/orders.controller';
import { requireAuth, requireRole } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { idParams, orderCodeParams, orderListQuery, orderStatusBody, paymentBody } from '../validators/schemas';

const router = Router();
const admin = [requireAuth, requireRole('ADMIN')];

router.get('/', ...admin, validate(orderListQuery, 'query'), listOrders);
router.get('/code/:code', ...admin, validate(orderCodeParams, 'params'), getOrderByCode);
router.put('/:id/status', ...admin, validate(idParams, 'params'), validate(orderStatusBody), updateOrderStatus);
router.put('/:id/payment', ...admin, validate(idParams, 'params'), validate(paymentBody), updatePayment);
export default router;
