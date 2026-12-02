import pool from '../config/db.js';
import { isValidKontak } from './authController.js';
import { resetDemoDatabaseFromSql } from '../database/resetDemoDb.js';

const BUILDINGS = ['Gedung Utama', 'Techno', 'TA', 'RTF', 'Area Lainnya'];
const CLAY_KEYS = new Set(['all', 'electronics', 'idcard', 'wallet', 'keys', 'tumbler', 'backpack', 'other']);

/* ==================== KATEGORI CRUD ==================== */
export async function listKategori(_req, res, next) {
  try {
    const [rows] = await pool.query('SELECT id_kategori, nama_kategori, clay_key FROM kategori_barang ORDER BY id_kategori ASC');
    return res.json({ ok: true, data: rows });
  } catch (err) {
    return next(err);
  }
}

export async function createKategori(req, res, next) {
  try {
    const clean = String(req.body.nama_kategori || '').trim();
    const clayKey = CLAY_KEYS.has(req.body.clay_key) ? req.body.clay_key : 'other';
    if (!clean) return res.status(400).json({ ok: false, message: 'Nama kategori wajib diisi.' });
    if (clean.length > 50) return res.status(400).json({ ok: false, message: 'Nama kategori maksimal 50 karakter.' });

    const [dup] = await pool.query(
      'SELECT id_kategori FROM kategori_barang WHERE LOWER(nama_kategori) = ? LIMIT 1',
      [clean.toLowerCase()]
    );
    if (dup.length > 0) {
      return res.status(409).json({ ok: false, message: `Kategori "${clean}" sudah terdaftar.` });
    }

    const [ins] = await pool.query('INSERT INTO kategori_barang (nama_kategori, clay_key) VALUES (?, ?)', [
      clean,
      clayKey,
    ]);
    return res.status(201).json({
      ok: true,
      message: `Kategori "${clean}" berhasil ditambahkan.`,
      data: { id_kategori: ins.insertId, nama_kategori: clean, clay_key: clayKey },
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateKategori(req, res, next) {
  try {
    const id = Number(req.params.id);
    const clean = String(req.body.nama_kategori || '').trim();
    const clayKey = req.body.clay_key && CLAY_KEYS.has(req.body.clay_key) ? req.body.clay_key : null;

    if (!clean) return res.status(400).json({ ok: false, message: 'Nama kategori wajib diisi.' });
    if (clean.length > 50) return res.status(400).json({ ok: false, message: 'Nama kategori maksimal 50 karakter.' });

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
    return next(err);
  }
}

export async function deleteKategori(req, res, next) {
  try {
    const id = Number(req.params.id);
    const [[usage]] = await pool.query('SELECT COUNT(*) AS cnt FROM laporan_barang WHERE id_kategori = ?', [id]);
    const usedCount = Number(usage?.cnt || 0);
    if (usedCount > 0) {
      return res.status(409).json({
        ok: false,
        message: `Penghapusan ditolak: kategori masih dipakai oleh ${usedCount} transaksi laporan.`,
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
    const [rows] = await pool.query('SELECT id_pelapor, nama, nim, kontak FROM pelapor ORDER BY id_pelapor ASC');
    return res.json({ ok: true, data: rows });
  } catch (err) {
    return next(err);
  }
}

export async function createPelapor(req, res, next) {
  try {
    const nama = String(req.body.nama || '').trim();
    const nim = String(req.body.nim || '').trim();
    const kontak = String(req.body.kontak || '').trim();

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
        message: 'Kontak harus berupa nomor HP Indonesia (08xx / +62xx) atau email yang valid.',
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
      data: { id_pelapor: ins.insertId, nama, nim, kontak },
    });
  } catch (err) {
    return next(err);
  }
}

export async function updatePelapor(req, res, next) {
  try {
    const id = Number(req.params.id);
    const nama = String(req.body.nama || '').trim();
    const nim = String(req.body.nim || '').trim();
    const kontak = String(req.body.kontak || '').trim();

    if (!nama || !nim || !kontak) {
      return res.status(400).json({ ok: false, message: 'Nama, NIM, dan kontak pelapor wajib diisi.' });
    }
    if (!isValidKontak(kontak)) {
      return res.status(400).json({
        ok: false,
        message: 'Kontak harus berupa nomor HP Indonesia (08xx / +62xx) atau email yang valid.',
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
    return next(err);
  }
}

export async function deletePelapor(req, res, next) {
  try {
    const id = Number(req.params.id);
    const [[usage]] = await pool.query('SELECT COUNT(*) AS cnt FROM laporan_barang WHERE id_pelapor = ?', [id]);
    const usedCount = Number(usage?.cnt || 0);
    if (usedCount > 0) {
      return res.status(409).json({
        ok: false,
        message: `Penghapusan ditolak: pelapor masih memiliki ${usedCount} laporan di sistem.`,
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
    const { fromDate = '', toDate = '' } = req.query;
    const where = [];
    const params = [];
    if (fromDate) {
      where.push('tanggal >= ?');
      params.push(String(fromDate));
    }
    if (toDate) {
      where.push('tanggal <= ?');
      params.push(String(toDate));
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const [rows] = await pool.query(`SELECT id_kategori, tipe, gedung, status, verifikasi FROM laporan_barang ${whereSql}`, params);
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
