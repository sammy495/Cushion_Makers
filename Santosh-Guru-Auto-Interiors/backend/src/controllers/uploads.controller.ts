import { Request, Response } from 'express';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';

/** Returns the public path of the stored image. Store this path in the database, never the file bytes. */
export const uploadImage = asyncHandler(async (req: Request, res: Response) => {
  if (!req.file) throw new AppError(400, 'No file received. Send multipart/form-data with a field named "file".');
  const category = String(req.params.category);
  res.status(201).json({
    path: `/uploads/${category}/${req.file.filename}`,
    mimetype: req.file.mimetype,
    size: req.file.size,
  });
});
