import crypto from 'node:crypto';
import fs from 'node:fs';
import fsPromises from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import multer from 'multer';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const UPLOAD_DIR = path.resolve(__dirname, '..', 'uploads');

if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

// Strict MIME-to-extension allow-list (blocks .svg, .html, .js, .php, double extensions, etc.)
const MIME_TO_EXTENSIONS = {
  'image/jpeg': new Set(['.jpg', '.jpeg']),
  'image/png': new Set(['.png']),
  'image/webp': new Set(['.webp']),
};

const MAX_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB strict security limit

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, UPLOAD_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const allowedExts = MIME_TO_EXTENSIONS[file.mimetype];
    const safeExt = allowedExts && allowedExts.has(ext) ? ext : '.jpg';
    cb(null, `${crypto.randomUUID()}${safeExt}`);
  },
});

const fileFilter = (_req, file, cb) => {
  const ext = path.extname(file.originalname || '').toLowerCase();
  const allowedExts = MIME_TO_EXTENSIONS[file.mimetype];
  if (allowedExts && allowedExts.has(ext)) {
    cb(null, true);
  } else {
    const err = new Error('Format file tidak didukung. Hanya gambar JPG, PNG, atau WEBP yang diizinkan.');
    err.statusCode = 400;
    cb(err);
  }
};

const uploader = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: MAX_SIZE_BYTES,
    files: 1,
  },
});

export function uploadSingleImage(fieldName) {
  const mw = uploader.single(fieldName);
  return (req, res, next) => {
    mw(req, res, (err) => {
      if (!err) return next();
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return res.status(400).json({ ok: false, message: 'Ukuran gambar maksimal 2 MB.' });
        }
        return res.status(400).json({ ok: false, message: 'Gagal mengunggah file gambar.' });
      }
      return res.status(err.statusCode || 400).json({
        ok: false,
        message: err.message || 'File gambar tidak valid.',
      });
    });
  };
}

/**
 * Safely deletes a local file under backend/uploads/ while blocking any path traversal outside UPLOAD_DIR.
 */
export async function removeUploadFileSafe(rawUrl) {
  const clean = String(rawUrl || '').trim();
  if (!clean.startsWith('/uploads/')) return false;
  const filename = path.basename(clean);
  if (!filename || filename === '.' || filename === '..') return false;
  const fullPath = path.resolve(UPLOAD_DIR, filename);
  if (!fullPath.startsWith(`${UPLOAD_DIR}${path.sep}`)) return false;
  try {
    await fsPromises.unlink(fullPath);
    return true;
  } catch {
    return false;
  }
}
