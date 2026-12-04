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
import { uploadSingleImage } from './middlewares/uploadMiddleware.js';
import * as authController from './controllers/authController.js';
import * as itemController from './controllers/itemController.js';
import * as claimController from './controllers/claimController.js';
import * as masterController from './controllers/masterController.js';

const app = express();
const PORT = Number(process.env.PORT || 5000);

const FRONTEND_DIR = path.resolve(__dirname, '..', 'frontend');
const UPLOADS_DIR = path.resolve(__dirname, 'uploads');
const FRONTEND_IMAGES_DIR = path.resolve(FRONTEND_DIR, 'assets', 'images');

fs.mkdirSync(UPLOADS_DIR, { recursive: true });

// Environment-aware CORS: defaults to '*' in local dev when FRONTEND_URL is unset or '*',
// and enforces strict origin allow-list (+ *.vercel.app) when FRONTEND_URL is set in production.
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
  cors(
    allowWildcardCors
      ? {
          origin: '*',
          methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
          allowedHeaders: ['Content-Type', 'Authorization'],
        }
      : {
          origin(origin, callback) {
            if (isOriginAllowed(origin)) {
              return callback(null, true);
            }
            const err = new Error(`Origin tidak diizinkan oleh kebijakan CORS: ${origin}`);
            err.statusCode = 403;
            return callback(err);
          },
          credentials: true,
          methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
          allowedHeaders: ['Content-Type', 'Authorization'],
        }
  )
);
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

// Static assets: uploaded photos, local images fallback, and pure HTML/CSS/JS frontend
const setCrossOriginMediaHeaders = (res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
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

// Health check
app.get('/api/health', async (_req, res) => {
  try {
    await verifyConnection();
    res.json({ ok: true, status: 'connected', database: process.env.DB_NAME || 'findit_polibatam' });
  } catch (err) {
    res.status(500).json({ ok: false, status: 'db_error', message: err.message });
  }
});

// Auth routes (public login/register; protected /me, /profile, /password)
app.post('/api/auth/login', authController.login);
app.post('/api/auth/register', authController.register);
app.get('/api/auth/me', verifyToken, authController.me);
app.put('/api/auth/profile', verifyToken, uploadSingleImage('avatar'), authController.updateProfile);
app.put('/api/auth/password', verifyToken, authController.updatePassword);

// Item report routes (strictly authenticated)
app.get('/api/items/stats', verifyToken, itemController.getPublicStats);
app.get('/api/items', verifyToken, itemController.listItems);
app.post('/api/items', verifyToken, uploadSingleImage('foto'), itemController.createItem);
app.put('/api/items/:id', verifyToken, uploadSingleImage('foto'), itemController.updateItem);
app.patch('/api/items/:id/status', verifyToken, requireAdmin, itemController.updateItemStatus);
app.patch('/api/items/:id/verifikasi', verifyToken, requireAdmin, itemController.updateItemVerifikasi);
app.delete('/api/items/:id', verifyToken, requireAdmin, itemController.deleteItem);

// Claim routes (strictly authenticated)
app.get('/api/claims', verifyToken, claimController.listClaims);
app.post('/api/claims', verifyToken, uploadSingleImage('lampiran'), claimController.createClaim);
app.patch('/api/claims/:id', verifyToken, requireAdmin, claimController.updateClaimChecklist);
app.post('/api/claims/:id/decision', verifyToken, requireAdmin, claimController.decideClaim);

// Master data & Analytics routes (strictly authenticated)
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

// Centralized error handler
app.use((err, _req, res, _next) => {
  console.error('[FindIt Server Error]', err);
  const status = err.statusCode || 500;
  res.status(status).json({
    ok: false,
    message: err.message || 'Terjadi kesalahan internal pada server.',
  });
});

ensureSchemaMigrations()
  .then(() => {
    console.log('[FindIt DB] Schema migrations & demo name sync verified.');
  })
  .catch((err) => {
    console.warn('[FindIt DB] Startup migration skipped:', err.message);
  });

app.listen(PORT, () => {
  console.log(`FindIt Polibatam server running at http://localhost:${PORT}`);
});
