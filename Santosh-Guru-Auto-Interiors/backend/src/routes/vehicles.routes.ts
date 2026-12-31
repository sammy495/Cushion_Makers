import { Router } from 'express';
import { createVehicle, deleteVehicle, getVehicle, listVehicles, updateVehicle } from '../controllers/vehicles.controller';
import { optionalAuth, requireAuth, requireRole } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { idParams, scopeQuery, vehicleBody, vehicleUpdate } from '../validators/schemas';

const router = Router();
const admin = [requireAuth, requireRole('ADMIN')];

router.get('/', optionalAuth, validate(scopeQuery, 'query'), listVehicles);
router.get('/:id', optionalAuth, validate(idParams, 'params'), getVehicle);
router.post('/', ...admin, validate(vehicleBody), createVehicle);
router.put('/:id', ...admin, validate(idParams, 'params'), validate(vehicleUpdate), updateVehicle);
router.delete('/:id', ...admin, validate(idParams, 'params'), deleteVehicle);
export default router;
