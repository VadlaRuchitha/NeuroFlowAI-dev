import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { httpError } from '../utils/httpError.js';

const allowedExtensions = new Set(['.pdf', '.docx', '.txt', '.md', '.csv', '.png', '.jpg', '.jpeg', '.webp']);
const fileTypeByExtension = { '.pdf': 'pdf', '.docx': 'docx', '.txt': 'txt', '.md': 'md', '.csv': 'csv', '.png': 'image', '.jpg': 'image', '.jpeg': 'image', '.webp': 'image' };

const storage = multer.diskStorage({
  destination(req, file, callback) {
    const target = path.resolve('uploads', req.auth.id, req.params.workspaceId);
    fs.mkdirSync(target, { recursive: true });
    callback(null, target);
  },
  filename(req, file, callback) {
    const extension = path.extname(file.originalname).toLowerCase();
    const safeBase = path.basename(file.originalname, extension).replace(/[^a-z0-9_-]/gi, '-').slice(0, 80) || 'document';
    callback(null, `${Date.now()}-${safeBase}${extension}`);
  }
});

export const uploadDocument = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter(req, file, callback) {
    const extension = path.extname(file.originalname).toLowerCase();
    if (!allowedExtensions.has(extension)) return callback(httpError(400, 'Unsupported file type. Upload PDF, DOCX, TXT, MD, CSV, PNG, JPG, JPEG, or WEBP files.'));
    callback(null, true);
  }
}).single('file');

export function getFileType(filename) {
  return fileTypeByExtension[path.extname(filename).toLowerCase()];
}

export function uploadErrorHandler(error, req, res, next) {
  if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') return next(httpError(400, 'Upload exceeds the 10MB file limit'));
  next(error);
}
