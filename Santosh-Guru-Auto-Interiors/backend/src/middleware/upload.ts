import multer from 'multer';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { env } from '../config/env';
import { AppError } from '../utils/AppError';

export const UPLOAD_CATEGORIES = ['vehicles', 'products', 'services', 'owners', 'logo'] as const;
export const uploadRoot = path.resolve(process.cwd(), env.UPLOAD_DIR);

const EXTENSIONS: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const storage = multer.diskStorage({
  destination: (req, _file, cb) => {
    const dir = path.join(uploadRoot, String(req.params.category));
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  // Server-generated names only; the client file name is never used on disk.
  filename: (_req, file, cb) => {
    cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${EXTENSIONS[file.mimetype] ?? ''}`);
  },
});

export const imageUpload = multer({
  storage,
  limits: { fileSize: env.MAX_UPLOAD_MB * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (!EXTENSIONS[file.mimetype]) {
      return cb(new AppError(400, 'Only JPEG, PNG or WebP images are allowed') as unknown as Error);
    }
    return cb(null, true);
  },
}).single('file');
