import { Router, RequestHandler } from 'express';
import { uploadImage } from '../controllers/uploads.controller';
import { requireAuth, requireRole } from '../middleware/auth';
import { imageUpload, UPLOAD_CATEGORIES } from '../middleware/upload';
import { AppError } from '../utils/AppError';

const router = Router();

const checkCategory: RequestHandler = (req, _res, next) => {
  if (!(UPLOAD_CATEGORIES as readonly string[]).includes(String(req.params.category))) {
    return next(new AppError(400, `Upload category must be one of: ${UPLOAD_CATEGORIES.join(', ')}`));
  }
  return next();
};

router.post('/:category', requireAuth, requireRole('ADMIN'), checkCategory, imageUpload, uploadImage);
export default router;
