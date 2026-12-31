import { Router } from 'express';
import { createExpense, listExpenses } from '../controllers/expenses.controller';
import { requireAuth, requireRole } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { expenseBody } from '../validators/schemas';

const router = Router();
const admin = [requireAuth, requireRole('ADMIN')];

router.get('/', ...admin, listExpenses);
router.post('/', ...admin, validate(expenseBody), createExpense);
export default router;
