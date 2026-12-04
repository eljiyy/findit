import pool from '../config/db.js';
import { resetDemoDatabaseFromSql } from '../database/resetDemoDb.js';
import { isValidKontak, parsePositiveInt, sanitizeText } from '../utils/validator.js';

const BUILDINGS = ['Gedung Utama', 'Techno', 'TA', 'RTF', 'Area Lainnya'];
const CLAY_KEYS = new Set(['all', 'electronics', 'idcard', 'wallet', 'keys', 'tumbler', 'backpack', 'other']);

/* ==================== KATEGORI CRUD ==================== */
export async function listKategori(_req, res, next) {
  try {
    const [rows] = await pool.query(`
      SELECT
        k.id_kategori,
        k.nama_kategori,
        k.clay_key,
        COUNT(l.id_laporan) AS jumlah_laporan
      FROM kategori_barang k
      LEFT JOIN laporan_barang l ON l.id_kategori = k.id_kategori
      GROUP BY k.id_kategori, k.nama_kategori, k.clay_key
      ORDER BY k.id_kategori ASC
    `);
    return res.json({
      ok: true,
      data: rows.map((r) => ({ ...r, jumlah_laporan: Number(r.jumlah_laporan || 0) })),
    });
  } catch (err) {
    return next(err);
  }
}

export async function createKategori(req, res, next) {
  try {
    const clean = sanitizeText(req.body.nama_kategori, 50);
    const clayKey = CLAY_KEYS.has(req.body.clay_key) ? req.body.clay_key : 'other';
    if (clean.length < 2) return res.status(400).json({ ok: false, message: 'Nama kategori wajib diisi minimal 2 karakter.' });

    const [dup] = await pool.query(
      'SELECT id_kategori FROM kategori_barang WHERE LOWER(nama_kategori) = ? LIMIT 1',
      [clean.toLowerCase()]
    );
    if (dup.length > 0) {
      return res.status(409).json({ ok: false, message: `Nama kategori "${clean}" sudah ada.` });
    }

    const [ins] = await pool.query('INSERT INTO kategori_barang (nama_kategori, clay_key) VALUES (?, ?)', [
      clean,
      clayKey,
    ]);
    return res.status(201).json({
      ok: true,
      message: `Kategori "${clean}" berhasil ditambahkan.`,
      data: { id_kategori: ins.insertId, nama_kategori: clean, clay_key: clayKey, jumlah_laporan: 0 },
    });
  } catch (err) {
    if (err?.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ ok: false, message: 'Nama kategori sudah ada.' });
    }
    return next(err);
  }
}

export async function updateKategori(req, res, next) {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      return res.status(400).json({ ok: false, message: 'ID tidak valid.' });
    }
    const clean = sanitizeText(req.body.nama_kategori, 50);
    const clayKey = req.body.clay_key && CLAY_KEYS.has(req.body.clay_key) ? req.body.clay_key : null;

    if (clean.length < 2) return res.status(400).json({ ok: false, message: 'Nama kategori wajib diisi minimal 2 karakter.' });

    const [dup] = await pool.query(
      'SELECT id_kategori FROM kategori_barang WHERE id_kategori <> ? AND LOWER(nama_kategori) = ? LIMIT 1',
      [id, clean.toLowerCase()]
    );
    if (dup.length > 0) {
      return res.status(409).json({ ok: false, message: `Kategori "${clean}" sudah digunakan.` });
    }

    const [result] = clayKey
      ? await pool.query('UPDATE kategori_barang SET nama_kategori = ?, clay_key = ? WHERE id_kategori = ?', [
          clean,
          clayKey,
          id,
        ])
      : await pool.query('UPDATE kategori_barang SET nama_kategori = ? WHERE id_kategori = ?', [clean, id]);

    if (result.affectedRows === 0) {
      return res.status(404).json({ ok: false, message: 'Kategori tidak ditemukan.' });
    }
    return res.json({ ok: true, message: 'Kategori berhasil diperbarui.' });
  } catch (err) {
    if (err?.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ ok: false, message: 'Nama kategori sudah ada.' });
    }
    return next(err);
  }
}

export async function deleteKategori(req, res, next) {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      return res.status(400).json({ ok: false, message: 'ID tidak valid.' });
    }
    const [[usage]] = await pool.query('SELECT COUNT(*) AS total FROM laporan_barang WHERE id_kategori = ?', [id]);
    const total = Number(usage?.total || 0);
    if (total > 0) {
      return res.status(400).json({
        ok: false,
        message: 'Kategori tidak dapat dihapus karena masih digunakan oleh laporan barang.',
      });
    }
    const [result] = await pool.query('DELETE FROM kategori_barang WHERE id_kategori = ?', [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ ok: false, message: 'Kategori tidak ditemukan.' });
    }
    return res.json({ ok: true, message: 'Kategori berhasil dihapus.' });
  } catch (err) {
    return next(err);
  }
}

/* ==================== PELAPOR CRUD ==================== */
export async function listPelapor(_req, res, next) {
  try {
    const [rows] = await pool.query(`
      SELECT
        p.id_pelapor,
        p.nama,
        p.nim,
        p.kontak,
        COUNT(l.id_laporan) AS jumlah_laporan
      FROM pelapor p
      LEFT JOIN laporan_barang l ON l.id_pelapor = p.id_pelapor
      GROUP BY p.id_pelapor, p.nama, p.nim, p.kontak
      ORDER BY p.id_pelapor ASC
    `);
    return res.json({
      ok: true,
      data: rows.map((r) => ({ ...r, jumlah_laporan: Number(r.jumlah_laporan || 0) })),
    });
  } catch (err) {
    return next(err);
  }
}

export async function createPelapor(req, res, next) {
  try {
    const nama = sanitizeText(req.body.nama, 120);
    const nim = sanitizeText(req.body.nim, 30);
    const kontak = sanitizeText(req.body.kontak, 150);

    if (!nama || !nim || !kontak) {
      return res.status(400).json({ ok: false, message: 'Nama, NIM, dan kontak pelapor wajib diisi.' });
    }
    if (!/^[A-Za-z0-9.-]{3,30}$/.test(nim)) {
      return res.status(400).json({
        ok: false,
        message: 'Format NIM tidak valid (3-30 karakter alfanumerik).',
      });
    }
    if (!isValidKontak(kontak)) {
      return res.status(400).json({
        ok: false,
        message: 'Kontak harus berupa nomor HP Indonesia (08xx / 628xx) atau email yang valid.',
      });
    }

    const [dup] = await pool.query('SELECT id_pelapor FROM pelapor WHERE nim = ? LIMIT 1', [nim]);
    if (dup.length > 0) {
      return res.status(409).json({ ok: false, message: `NIM ${nim} sudah terdaftar di tabel pelapor.` });
    }

    const [ins] = await pool.query('INSERT INTO pelapor (nama, nim, kontak) VALUES (?, ?, ?)', [
      nama,
      nim,
      kontak,
    ]);
    return res.status(201).json({
      ok: true,
      message: `Pelapor "${nama}" berhasil ditambahkan.`,
      data: { id_pelapor: ins.insertId, nama, nim, kontak, jumlah_laporan: 0 },
    });
  } catch (err) {
    if (err?.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ ok: false, message: 'NIM pelapor sudah terdaftar.' });
    }
    return next(err);
  }
}

export async function updatePelapor(req, res, next) {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      return res.status(400).json({ ok: false, message: 'ID tidak valid.' });
    }
    const nama = sanitizeText(req.body.nama, 120);
    const nim = sanitizeText(req.body.nim, 30);
    const kontak = sanitizeText(req.body.kontak, 150);

    if (!nama || !nim || !kontak) {
      return res.status(400).json({ ok: false, message: 'Nama, NIM, dan kontak pelapor wajib diisi.' });
    }
    if (!/^[A-Za-z0-9.-]{3,30}$/.test(nim)) {
      return res.status(400).json({
        ok: false,
        message: 'Format NIM tidak valid (3-30 karakter alfanumerik).',
      });
    }
    if (!isValidKontak(kontak)) {
      return res.status(400).json({
        ok: false,
        message: 'Kontak harus berupa nomor HP Indonesia (08xx / 628xx) atau email yang valid.',
      });
    }

    const [dup] = await pool.query('SELECT id_pelapor FROM pelapor WHERE id_pelapor <> ? AND nim = ? LIMIT 1', [
      id,
      nim,
    ]);
    if (dup.length > 0) {
      return res.status(409).json({ ok: false, message: `NIM ${nim} sudah digunakan pelapor lain.` });
    }

    const [result] = await pool.query('UPDATE pelapor SET nama = ?, nim = ?, kontak = ? WHERE id_pelapor = ?', [
      nama,
      nim,
      kontak,
      id,
    ]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ ok: false, message: 'Data pelapor tidak ditemukan.' });
    }
    return res.json({ ok: true, message: 'Data pelapor berhasil diperbarui.' });
  } catch (err) {
    if (err?.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ ok: false, message: 'NIM pelapor sudah terdaftar.' });
    }
    return next(err);
  }
}

export async function deletePelapor(req, res, next) {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      return res.status(400).json({ ok: false, message: 'ID tidak valid.' });
    }
    const [[usage]] = await pool.query('SELECT COUNT(*) AS total FROM laporan_barang WHERE id_pelapor = ?', [id]);
    const total = Number(usage?.total || 0);
    if (total > 0) {
      return res.status(400).json({
        ok: false,
        message: 'Data pelapor tidak dapat dihapus karena masih memiliki riwayat laporan.',
      });
    }
    const [result] = await pool.query('DELETE FROM pelapor WHERE id_pelapor = ?', [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ ok: false, message: 'Data pelapor tidak ditemukan.' });
    }
    return res.json({ ok: true, message: 'Data pelapor berhasil dihapus.' });
  } catch (err) {
    return next(err);
  }
}

/* ==================== REKAP ANALYTICS & RESET SEED ==================== */
export async function getRekap(req, res, next) {
  try {
    const fromDate = String(req.query.fromDate || '').trim();
    const toDate = String(req.query.toDate || '').trim();
    const where = [];
    const params = [];

    if (fromDate && /^\d{4}-\d{2}-\d{2}$/.test(fromDate)) {
      where.push('tanggal >= ?');
      params.push(fromDate);
    }
    if (toDate && /^\d{4}-\d{2}-\d{2}$/.test(toDate)) {
      where.push('tanggal <= ?');
      params.push(toDate);
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const [rows] = await pool.query(
      `SELECT id_kategori, tipe, gedung, status, verifikasi FROM laporan_barang ${whereSql}`,
      params
    );
    const [katRows] = await pool.query('SELECT id_kategori, nama_kategori FROM kategori_barang ORDER BY id_kategori ASC');

    const total = rows.length;
    const aktif = rows.filter((r) => r.status === 'Aktif').length;
    const cocok = rows.filter((r) => r.status === 'Cocok/Ditemukan').length;
    const dikembalikan = rows.filter((r) => r.status === 'Dikembalikan').length;
    const ditutup = rows.filter((r) => r.status === 'Ditutup').length;
    const hilang = rows.filter((r) => r.tipe === 'Hilang').length;
    const ditemukan = rows.filter((r) => r.tipe === 'Ditemukan').length;
    const menungguVerifikasi = rows.filter((r) => r.verifikasi === 'Menunggu').length;
    const resolved = dikembalikan + ditutup;
    const resolutionRate = total > 0 ? Math.round((resolved / total) * 100) : 0;

    const byKategori = katRows.map((k) => ({
      id_kategori: k.id_kategori,
      nama_kategori: k.nama_kategori,
      count: rows.filter((r) => r.id_kategori === k.id_kategori).length,
    }));

    const byGedung = BUILDINGS.map((gedung) => ({
      gedung,
      count: rows.filter((r) => r.gedung === gedung).length,
    }));

    return res.json({
      ok: true,
      data: {
        total,
        aktif,
        cocok,
        dikembalikan,
        ditutup,
        hilang,
        ditemukan,
        menungguVerifikasi,
        resolutionRate,
        byKategori,
        byGedung,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function resetSeed(_req, res, next) {
  try {
    const result = await resetDemoDatabaseFromSql();
    return res.json({
      ok: true,
      message: `Database MySQL berhasil di-reset dari findit_polibatam.sql (${result.counts.laporan} laporan, ${result.counts.klaim} klaim, ${result.counts.accounts} akun demo).`,
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}
