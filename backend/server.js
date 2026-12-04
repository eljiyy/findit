import dotenv from 'dotenv';
import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '.env') });
dotenv.config();

import { verifyConnection, ensureSchemaMigrations } from './config/db.js';
import { verifyToken, requireAdmin } from './middlewares/authMiddleware.js';
import { createAuthRateLimiter, securityHeaders } from './middlewares/securityMiddleware.js';
import { uploadSingleImage } from './middlewares/uploadMiddleware.js';
import * as authController from './controllers/authController.js';
import * as itemController from './controllers/itemController.js';
import * as claimController from './controllers/claimController.js';
import * as masterController from './controllers/masterController.js';

const app = express();
const PORT = Number(process.env.PORT || 5000);

// Disable Express fingerprinting & enforce security headers
app.disable('x-powered-by');
app.use(securityHeaders);

const FRONTEND_DIR = path.resolve(__dirname, '..', 'frontend');
const UPLOADS_DIR = path.resolve(__dirname, 'uploads');
const FRONTEND_IMAGES_DIR = path.resolve(FRONTEND_DIR, 'assets', 'images');

fs.mkdirSync(UPLOADS_DIR, { recursive: true });

// Environment-aware CORS supporting local Express/XAMPP/Live Server + Vercel + process.env.FRONTEND_URL
const rawFrontendUrl = String(process.env.FRONTEND_URL ?? '*').trim();
const allowWildcardCors = rawFrontendUrl === '' || rawFrontendUrl === '*';

const configuredOrigins = rawFrontendUrl
  .split(',')
  .map((o) => o.trim().replace(/\/+$/, ''))
  .filter((o) => o && o !== '*');

const ALLOWED_ORIGINS = new Set([
  `http://localhost:${PORT}`,
  `http://127.0.0.1:${PORT}`,
  'http://localhost:5000',
  'http://127.0.0.1:5000',
  'http://localhost',
  'http://127.0.0.1',
  'http://localhost:5500',
  'http://127.0.0.1:5500',
  ...configuredOrigins,
]);

const VERCEL_ORIGIN_RE = /^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)*\.vercel\.app$/i;

function isOriginAllowed(origin) {
  if (!origin) return true; // Same-origin, curl, server-to-server
  const normalized = origin.replace(/\/+$/, '');
  if (ALLOWED_ORIGINS.has(normalized)) return true;
  if (VERCEL_ORIGIN_RE.test(normalized)) return true;
  return false;
}

app.use(
  cors({
    origin(origin, callback) {
      if (allowWildcardCors || isOriginAllowed(origin)) {
        return callback(null, true);
      }
      const err = new Error('Origin tidak diizinkan oleh kebijakan CORS.');
      err.statusCode = 403;
      return callback(err);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

// Prevent oversized payload DoS attacks
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// Static assets with proper cross-origin & MIME-sniff protection headers
const setCrossOriginMediaHeaders = (res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'public, max-age=86400');
};

app.use('/uploads', express.static(UPLOADS_DIR, { setHeaders: setCrossOriginMediaHeaders }));
app.use('/images', express.static(FRONTEND_IMAGES_DIR, { setHeaders: setCrossOriginMediaHeaders }));
app.use(
  express.static(FRONTEND_DIR, {
    setHeaders(res, filePath) {
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      if (filePath.endsWith('.html')) {
        res.setHeader('Cache-Control', 'no-cache');
      }
    },
  })
);

// Rate-limiters for public auth endpoints & password changes (max 10 attempts per IP per 15 minutes)
const authRateLimiter = createAuthRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxAttempts: 10,
  message: 'Terlalu banyak percobaan login. Silakan coba lagi dalam beberapa menit.',
});

const passwordRateLimiter = createAuthRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxAttempts: 10,
  message: 'Terlalu banyak percobaan ubah kata sandi. Silakan coba lagi nanti.',
});

// Public health check
app.get('/api/health', async (_req, res) => {
  try {
    await verifyConnection();
    res.json({ ok: true, status: 'connected', database: process.env.DB_NAME || 'findit_polibatam' });
  } catch (err) {
    console.error('[FindIt Health Error]', err);
    res.status(500).json({ ok: false, status: 'db_error', message: 'Koneksi database tidak tersedia.' });
  }
});

// Auth routes (public login/register with brute-force limiter; protected /me, /profile, /password)
app.post('/api/auth/login', authRateLimiter, authController.login);
app.post('/api/auth/register', authRateLimiter, authController.register);
app.get('/api/auth/me', verifyToken, authController.me);
app.put('/api/auth/profile', verifyToken, uploadSingleImage('avatar'), authController.updateProfile);
app.put('/api/auth/password', verifyToken, passwordRateLimiter, authController.updatePassword);

// Item report routes (strictly authenticated; ownership enforced in controller)
app.get('/api/items/stats', verifyToken, itemController.getPublicStats);
app.get('/api/items', verifyToken, itemController.listItems);
app.get('/api/items/:id', verifyToken, itemController.getItemById);
app.post('/api/items', verifyToken, uploadSingleImage('foto'), itemController.createItem);
app.put('/api/items/:id', verifyToken, uploadSingleImage('foto'), itemController.updateItem);
app.patch('/api/items/:id/status', verifyToken, requireAdmin, itemController.updateItemStatus);
app.patch('/api/items/:id/verifikasi', verifyToken, requireAdmin, itemController.updateItemVerifikasi);
app.delete('/api/items/:id', verifyToken, itemController.deleteItem);

// Claim routes (strictly authenticated; non-admin scoped to own claims)
app.get('/api/claims', verifyToken, claimController.listClaims);
app.post('/api/claims', verifyToken, uploadSingleImage('lampiran'), claimController.createClaim);
app.patch('/api/claims/:id', verifyToken, requireAdmin, claimController.updateClaimChecklist);
app.post('/api/claims/:id/decision', verifyToken, requireAdmin, claimController.decideClaim);

// Master data & Analytics routes (admin-only mutations & pelapor/rekap reads)
app.get('/api/kategori', verifyToken, masterController.listKategori);
app.post('/api/kategori', verifyToken, requireAdmin, masterController.createKategori);
app.put('/api/kategori/:id', verifyToken, requireAdmin, masterController.updateKategori);
app.delete('/api/kategori/:id', verifyToken, requireAdmin, masterController.deleteKategori);

app.get('/api/pelapor', verifyToken, requireAdmin, masterController.listPelapor);
app.post('/api/pelapor', verifyToken, requireAdmin, masterController.createPelapor);
app.put('/api/pelapor/:id', verifyToken, requireAdmin, masterController.updatePelapor);
app.delete('/api/pelapor/:id', verifyToken, requireAdmin, masterController.deletePelapor);

app.get('/api/rekap', verifyToken, requireAdmin, masterController.getRekap);

// One-click demo database reset (admin-only)
app.post('/api/admin/reset-demo', verifyToken, requireAdmin, masterController.resetSeed);
app.post('/api/rekap/reset-seed', verifyToken, requireAdmin, masterController.resetSeed);

// API 404 handler
app.use('/api', (_req, res) => {
  res.status(404).json({ ok: false, message: 'Endpoint API tidak ditemukan.' });
});

// Explicit login page route
app.get('/login', (_req, res) => {
  res.sendFile(path.join(FRONTEND_DIR, 'login.html'));
});

// SPA fallback for frontend (index.html enforces zero-flicker auth redirect to login.html)
app.get('*', (_req, res) => {
  res.sendFile(path.join(FRONTEND_DIR, 'index.html'));
});

// Safe global error handler — never leaks stack traces or raw MySQL errors to clients
app.use((err, _req, res, _next) => {
  console.error('[FindIt Server Error]', err);

  if (err?.type === 'entity.too.large') {
    return res.status(413).json({ ok: false, message: 'Ukuran payload melebihi batas maksimal (1 MB).' });
  }
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ ok: false, message: 'Format JSON pada permintaan tidak valid.' });
  }
  if (err?.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({ ok: false, message: 'Data sudah terdaftar dan tidak boleh duplikat.' });
  }

  const status = Number(err?.statusCode || err?.status || 500);
  const safeStatus = status >= 400 && status < 600 ? status : 500;
  const safeMessage =
    safeStatus < 500 && err?.message
      ? String(err.message)
      : 'Terjadi kesalahan internal pada server.';

  return res.status(safeStatus).json({ ok: false, message: safeMessage });
});

ensureSchemaMigrations()
  .then(() => {
    console.log('[FindIt DB] Schema migrations & demo name sync verified.');
  })
  .catch((err) => {
    console.warn('[FindIt DB] Startup migration skipped:', err.message || err.code || 'DB unavailable');
  });

app.listen(PORT, () => {
  console.log(`FindIt Polibatam server running at http://localhost:${PORT}`);
});
