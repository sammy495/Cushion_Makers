import { Router } from 'express';
import { login, logout, me } from '../controllers/auth.controller';
import { requireAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { loginBody } from '../validators/schemas';

const router = Router();
router.post('/login', validate(loginBody), login);
router.post('/logout', logout);
router.get('/me', requireAuth, me);
export default router;
