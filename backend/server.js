import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { verifyConnection } from './config/db.js';
import { verifyToken, optionalAuth, requireAdmin } from './middlewares/authMiddleware.js';
import { uploadSingleImage } from './middlewares/uploadMiddleware.js';
import * as authController from './controllers/authController.js';
import * as itemController from './controllers/itemController.js';
import * as claimController from './controllers/claimController.js';
import * as masterController from './controllers/masterController.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT || 5000);

const FRONTEND_DIR = path.resolve(__dirname, '..', 'frontend');
const UPLOADS_DIR = path.resolve(__dirname, 'uploads');
const FRONTEND_IMAGES_DIR = path.resolve(FRONTEND_DIR, 'assets', 'images');

app.use(cors());
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

// Static assets: uploaded photos, local images fallback, and pure HTML/CSS/JS frontend
app.use('/uploads', express.static(UPLOADS_DIR));
app.use('/images', express.static(FRONTEND_IMAGES_DIR));
app.use(express.static(FRONTEND_DIR));

// Health check
app.get('/api/health', async (_req, res) => {
  try {
    await verifyConnection();
    res.json({ ok: true, status: 'connected', database: process.env.DB_NAME || 'findit_polibatam' });
  } catch (err) {
    res.status(500).json({ ok: false, status: 'db_error', message: err.message });
  }
});

// Auth routes
app.post('/api/auth/login', authController.login);
app.post('/api/auth/register', authController.register);
app.get('/api/auth/me', verifyToken, authController.me);

// Item report routes
app.get('/api/items/stats', itemController.getPublicStats);
app.get('/api/items', optionalAuth, itemController.listItems);
app.post('/api/items', verifyToken, uploadSingleImage('foto'), itemController.createItem);
app.put('/api/items/:id', verifyToken, uploadSingleImage('foto'), itemController.updateItem);
app.patch('/api/items/:id/status', verifyToken, requireAdmin, itemController.updateItemStatus);
app.patch('/api/items/:id/verifikasi', verifyToken, requireAdmin, itemController.updateItemVerifikasi);
app.delete('/api/items/:id', verifyToken, requireAdmin, itemController.deleteItem);

// Claim routes
app.get('/api/claims', verifyToken, claimController.listClaims);
app.post('/api/claims', verifyToken, uploadSingleImage('lampiran'), claimController.createClaim);
app.patch('/api/claims/:id', verifyToken, requireAdmin, claimController.updateClaimChecklist);
app.post('/api/claims/:id/decision', verifyToken, requireAdmin, claimController.decideClaim);

// Master data & Analytics routes
app.get('/api/kategori', masterController.listKategori);
app.post('/api/kategori', verifyToken, requireAdmin, masterController.createKategori);
app.put('/api/kategori/:id', verifyToken, requireAdmin, masterController.updateKategori);
app.delete('/api/kategori/:id', verifyToken, requireAdmin, masterController.deleteKategori);

app.get('/api/pelapor', verifyToken, requireAdmin, masterController.listPelapor);
app.post('/api/pelapor', verifyToken, requireAdmin, masterController.createPelapor);
app.put('/api/pelapor/:id', verifyToken, requireAdmin, masterController.updatePelapor);
app.delete('/api/pelapor/:id', verifyToken, requireAdmin, masterController.deletePelapor);

app.get('/api/rekap', verifyToken, requireAdmin, masterController.getRekap);
app.post('/api/rekap/reset-seed', verifyToken, requireAdmin, masterController.resetSeed);

// API 404 handler
app.use('/api', (_req, res) => {
  res.status(404).json({ ok: false, message: 'Endpoint API tidak ditemukan.' });
});

// SPA fallback for frontend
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

app.listen(PORT, () => {
  console.log(`FindIt Polibatam server running at http://localhost:${PORT}`);
});
