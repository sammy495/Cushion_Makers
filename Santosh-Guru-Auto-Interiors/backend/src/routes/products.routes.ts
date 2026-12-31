import { Router } from 'express';
import { createProduct, deleteProduct, getProduct, listProducts, updateProduct } from '../controllers/products.controller';
import { optionalAuth, requireAuth, requireRole } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { idParams, productBody, productQuery, productUpdate } from '../validators/schemas';

const router = Router();
const admin = [requireAuth, requireRole('ADMIN')];

router.get('/', optionalAuth, validate(productQuery, 'query'), listProducts);
router.get('/:id', optionalAuth, validate(idParams, 'params'), getProduct);
router.post('/', ...admin, validate(productBody), createProduct);
router.put('/:id', ...admin, validate(idParams, 'params'), validate(productUpdate), updateProduct);
router.delete('/:id', ...admin, validate(idParams, 'params'), deleteProduct);
export default router;
