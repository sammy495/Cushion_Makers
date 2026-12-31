import { Router } from 'express';
import { readSettings, writeSettings } from '../controllers/settings.controller';
import { requireAuth, requireRole } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { settingsBody } from '../validators/schemas';

const router = Router();
router.get('/', readSettings);
router.put('/', requireAuth, requireRole('ADMIN'), validate(settingsBody), writeSettings);
export default router;
