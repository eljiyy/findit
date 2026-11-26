import pool from '../config/db.js';
import { isValidKontak } from './authController.js';

const BUILDINGS = new Set(['Gedung Utama', 'Techno', 'TA', 'RTF', 'Area Lainnya']);
const STATUS_OPTIONS = new Set(['Aktif', 'Cocok/Ditemukan', 'Dikembalikan', 'Ditutup']);
const VERIF_OPTIONS = new Set(['Menunggu', 'Valid', 'Tidak Valid']);

function todayISO() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatKodeLaporan(id) {
  return `FND-${String(id).padStart(3, '0')}`;
}

function parseJsonSafe(val, fallback) {
  if (val === null || val === undefined) return fallback;
  if (typeof val === 'object') return val;
  try {
    return JSON.parse(val);
  } catch {
    return fallback;
  }
}

export function mapRowToLaporanView(row, sessionUser) {
  const isAdmin = sessionUser?.role === 'admin';
  const isOwner = Boolean(sessionUser && row.pelapor_nim === sessionUser.nim);
  const canSeePrivate = isAdmin || isOwner;

  const rawPelapor = {
    id_pelapor: row.id_pelapor,
    nama: row.pelapor_nama || 'Mahasiswa Polibatam',
    nim: row.pelapor_nim || '-',
    kontak: row.pelapor_kontak || '-',
  };

  return {
    id_laporan: row.id_laporan,
    id_kategori: row.id_kategori,
    id_pelapor: row.id_pelapor,
    tipe: row.tipe,
    nama_barang: row.nama_barang,
    tanggal: String(row.tanggal).slice(0, 10),
    gedung: row.gedung,
    lokasi: row.lokasi,
    ciri: row.ciri,
    status: row.status,
    verifikasi: row.verifikasi,
    catatan_admin: row.catatan_admin || '',
    kontak: canSeePrivate ? row.kontak : 'Terlindungi · Verifikasi via Petugas',
    foto: row.foto || '/images/bgpoltek.jpeg',
    dibuat: row.dibuat ? new Date(row.dibuat).toISOString() : new Date().toISOString(),
    bukti_pertanyaan: parseJsonSafe(row.bukti_pertanyaan, []),
    kode_laporan: formatKodeLaporan(row.id_laporan),
    kategori_nama: row.nama_kategori || 'Lainnya',
    kategori_clay: row.clay_key || 'other',
    kontak_termasking: !canSeePrivate,
    pelapor: canSeePrivate
      ? rawPelapor
      : {
          ...rawPelapor,
          nama: rawPelapor.nim === '0000000001' ? 'Petugas Keamanan Kampus' : 'Mahasiswa Polibatam',
          nim: '••••••••••',
          kontak: 'Terlindungi',
        },
  };
}

const JOIN_SELECT = `
  SELECT
    l.*,
    k.nama_kategori,
    k.clay_key,
    p.nama AS pelapor_nama,
    p.nim AS pelapor_nim,
    p.kontak AS pelapor_kontak
  FROM laporan_barang l
  JOIN kategori_barang k ON k.id_kategori = l.id_kategori
  JOIN pelapor p ON p.id_pelapor = l.id_pelapor
`;

export async function listItems(req, res, next) {
  try {
    const { statusTab = '', location = '', categories = '', q = '' } = req.query;
    const where = [];
    const params = [];

    if (statusTab === 'hilang') {
      where.push("l.tipe = 'Hilang' AND l.status NOT IN ('Dikembalikan', 'Ditutup')");
    } else if (statusTab === 'ditemukan') {
      where.push("l.tipe = 'Ditemukan' AND l.status NOT IN ('Dikembalikan', 'Ditutup')");
    } else if (statusTab === 'selesai') {
      where.push("l.status IN ('Dikembalikan', 'Ditutup')");
    }

    if (location === 'utama') {
      where.push("l.gedung = 'Gedung Utama'");
    } else if (location === 'tekno') {
      where.push("l.gedung = 'Techno'");
    } else if (location === 'parkir') {
      where.push("LOWER(l.lokasi) LIKE '%parkir%'");
    } else if (location === 'kantin') {
      where.push("LOWER(l.lokasi) LIKE '%kantin%'");
    }

    const catTokens = String(categories || '')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    if (catTokens.length > 0) {
      const clayKeys = new Set();
      catTokens.forEach((group) => {
        if (group === 'elektronik') clayKeys.add('electronics');
        else if (group === 'kunci') clayKeys.add('keys');
        else if (group === 'ktm') clayKeys.add('idcard');
        else if (group === 'pribadi') {
          clayKeys.add('wallet');
          clayKeys.add('tumbler');
          clayKeys.add('backpack');
          clayKeys.add('other');
          clayKeys.add('all');
        }
      });
      if (clayKeys.size > 0) {
        const list = Array.from(clayKeys);
        where.push(`k.clay_key IN (${list.map(() => '?').join(',')})`);
        params.push(...list);
      }
    }

    const search = String(q || '').trim().toLowerCase();
    if (search) {
      const like = `%${search}%`;
      where.push(
        "(LOWER(CONCAT('FND-', LPAD(l.id_laporan, 3, '0'))) LIKE ? OR LOWER(l.nama_barang) LIKE ? OR LOWER(k.nama_kategori) LIKE ? OR LOWER(l.gedung) LIKE ? OR LOWER(l.lokasi) LIKE ? OR LOWER(l.ciri) LIKE ?)"
      );
      params.push(like, like, like, like, like, like);
    }

    const sql = `${JOIN_SELECT} ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY l.tanggal DESC, l.id_laporan DESC`;
    const [rows] = await pool.query(sql, params);
    const items = rows.map((row) => mapRowToLaporanView(row, req.user));

    return res.json({ ok: true, data: items });
  } catch (err) {
    return next(err);
  }
}

export async function getPublicStats(_req, res, next) {
  try {
    const [[lapStats]] = await pool.query(
      `SELECT
        SUM(status = 'Aktif') AS aktif,
        SUM(status = 'Dikembalikan') AS kembali
       FROM laporan_barang`
    );
    const [[claimStats]] = await pool.query(
      `SELECT COUNT(*) AS diproses FROM klaim_barang WHERE status = 'Menunggu'`
    );
    return res.json({
      ok: true,
      data: {
        aktif: Number(lapStats?.aktif || 0),
        kembali: Number(lapStats?.kembali || 0),
        diproses: Number(claimStats?.diproses || 0),
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function validateLaporanPayload(body) {
  const tipe = String(body.tipe || '');
  const id_kategori = Number(body.id_kategori);
  const nama_barang = String(body.nama_barang || '').trim();
  const tanggal = String(body.tanggal || '').slice(0, 10);
  const gedung = String(body.gedung || '');
  const lokasi = String(body.lokasi || '').trim();
  const ciri = String(body.ciri || '').trim();
  const kontak = String(body.kontak || '').trim();

  if (!['Hilang', 'Ditemukan'].includes(tipe)) return 'Tipe laporan wajib dipilih.';
  if (!id_kategori) return 'Kategori barang wajib dipilih.';
  const [katRows] = await pool.query('SELECT id_kategori FROM kategori_barang WHERE id_kategori = ? LIMIT 1', [
    id_kategori,
  ]);
  if (katRows.length === 0) return 'Kategori barang tidak ditemukan.';
  if (nama_barang.length < 2) return 'Nama barang wajib diisi minimal 2 karakter.';
  if (!tanggal) return 'Tanggal kejadian wajib diisi.';
  if (tanggal > todayISO()) return 'Tanggal kejadian tidak boleh di masa depan.';
  if (!BUILDINGS.has(gedung)) return 'Gedung Polibatam tidak valid.';
  if (lokasi.length < 2) return 'Lokasi spesifik wajib diisi.';
  if (ciri.length < 5) return 'Ciri-ciri fisik barang wajib diisi (minimal 5 karakter).';
  if (!isValidKontak(kontak)) {
    return 'Kontak wajib valid: gunakan nomor HP (08xx / +62xx) atau alamat email.';
  }
  return '';
}

export async function createItem(req, res, next) {
  try {
    const errMsg = await validateLaporanPayload(req.body);
    if (errMsg) return res.status(400).json({ ok: false, message: errMsg });

    let idPelapor = Number(req.body.id_pelapor || 0);
    if (req.user.role === 'admin' && idPelapor > 0) {
      const [pCheck] = await pool.query('SELECT id_pelapor FROM pelapor WHERE id_pelapor = ? LIMIT 1', [idPelapor]);
      if (pCheck.length === 0) return res.status(400).json({ ok: false, message: 'Data pelapor tidak ditemukan.' });
    } else {
      const [pOwn] = await pool.query('SELECT id_pelapor FROM pelapor WHERE nim = ? LIMIT 1', [req.user.nim]);
      if (pOwn.length > 0) {
        idPelapor = pOwn[0].id_pelapor;
      } else {
        const [insPel] = await pool.query('INSERT INTO pelapor (nama, nim, kontak) VALUES (?, ?, ?)', [
          req.user.nama,
          req.user.nim,
          req.user.nohp || req.user.email || req.body.kontak.trim(),
        ]);
        idPelapor = insPel.insertId;
      }
    }

    const fotoPath = req.file ? `/uploads/${req.file.filename}` : '/images/bgpoltek.jpeg';
    const defaultQuestions = [
      'Cocokkan ciri fisik khusus barang sesuai laporan',
      'Tunjukkan kartu identitas (KTM/KTP) saat verifikasi di Pos Security',
    ];

    const [insertRes] = await pool.query(
      `INSERT INTO laporan_barang
       (id_kategori, id_pelapor, tipe, nama_barang, tanggal, gedung, lokasi, ciri, status, verifikasi, catatan_admin, kontak, foto, dibuat, bukti_pertanyaan)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Aktif', 'Menunggu', '', ?, ?, NOW(), ?)`,
      [
        Number(req.body.id_kategori),
        idPelapor,
        req.body.tipe,
        req.body.nama_barang.trim(),
        String(req.body.tanggal).slice(0, 10),
        req.body.gedung,
        req.body.lokasi.trim(),
        req.body.ciri.trim(),
        req.body.kontak.trim(),
        fotoPath,
        JSON.stringify(defaultQuestions),
      ]
    );

    const [rows] = await pool.query(`${JOIN_SELECT} WHERE l.id_laporan = ? LIMIT 1`, [insertRes.insertId]);
    const created = mapRowToLaporanView(rows[0], req.user);

    return res.status(201).json({
      ok: true,
      message: `Laporan ${created.kode_laporan} tersimpan dengan status Aktif dan menunggu verifikasi petugas.`,
      data: created,
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateItem(req, res, next) {
  try {
    const id = Number(req.params.id);
    const [existingRows] = await pool.query(`${JOIN_SELECT} WHERE l.id_laporan = ? LIMIT 1`, [id]);
    if (existingRows.length === 0) {
      return res.status(404).json({ ok: false, message: 'Laporan tidak ditemukan.' });
    }
    const existing = existingRows[0];
    const isAdmin = req.user.role === 'admin';
    if (!isAdmin && existing.pelapor_nim !== req.user.nim) {
      return res.status(403).json({ ok: false, message: 'Anda hanya dapat mengubah laporan milik Anda sendiri.' });
    }

    const errMsg = await validateLaporanPayload(req.body);
    if (errMsg) return res.status(400).json({ ok: false, message: errMsg });

    let idPelapor = existing.id_pelapor;
    if (isAdmin && Number(req.body.id_pelapor) > 0) {
      const [pCheck] = await pool.query('SELECT id_pelapor FROM pelapor WHERE id_pelapor = ? LIMIT 1', [
        Number(req.body.id_pelapor),
      ]);
      if (pCheck.length > 0) idPelapor = Number(req.body.id_pelapor);
    }

    let nextFoto = existing.foto;
    if (req.file) {
      nextFoto = `/uploads/${req.file.filename}`;
    } else if (req.body.remove_foto === 'true') {
      nextFoto = '/images/bgpoltek.jpeg';
    }

    const resetVerif = !isAdmin;
    await pool.query(
      `UPDATE laporan_barang
       SET id_kategori = ?, id_pelapor = ?, tipe = ?, nama_barang = ?, tanggal = ?, gedung = ?, lokasi = ?, ciri = ?, kontak = ?, foto = ?,
           verifikasi = ?, catatan_admin = ?
       WHERE id_laporan = ?`,
      [
        Number(req.body.id_kategori),
        idPelapor,
        req.body.tipe,
        req.body.nama_barang.trim(),
        String(req.body.tanggal).slice(0, 10),
        req.body.gedung,
        req.body.lokasi.trim(),
        req.body.ciri.trim(),
        req.body.kontak.trim(),
        nextFoto,
        resetVerif ? 'Menunggu' : existing.verifikasi,
        resetVerif ? '' : existing.catatan_admin || '',
        id,
      ]
    );

    const [rows] = await pool.query(`${JOIN_SELECT} WHERE l.id_laporan = ? LIMIT 1`, [id]);
    return res.json({
      ok: true,
      message: 'Perubahan laporan berhasil disimpan.',
      data: mapRowToLaporanView(rows[0], req.user),
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateItemStatus(req, res, next) {
  try {
    const id = Number(req.params.id);
    const status = String(req.body.status || '');
    if (!STATUS_OPTIONS.has(status)) {
      return res.status(400).json({ ok: false, message: 'Status laporan tidak valid.' });
    }
    const [result] = await pool.query('UPDATE laporan_barang SET status = ? WHERE id_laporan = ?', [status, id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ ok: false, message: 'Laporan tidak ditemukan.' });
    }
    return res.json({ ok: true, message: `Status laporan diubah menjadi "${status}".` });
  } catch (err) {
    return next(err);
  }
}

export async function updateItemVerifikasi(req, res, next) {
  try {
    const id = Number(req.params.id);
    const verifikasi = String(req.body.verifikasi || '');
    const catatan_admin = String(req.body.catatan_admin || '').trim();
    if (!VERIF_OPTIONS.has(verifikasi)) {
      return res.status(400).json({ ok: false, message: 'Status verifikasi tidak valid.' });
    }
    if (verifikasi === 'Tidak Valid' && !catatan_admin) {
      return res.status(400).json({
        ok: false,
        message: 'Alasan penolakan wajib diisi saat menandai Tidak Valid.',
      });
    }
    const [result] = await pool.query(
      'UPDATE laporan_barang SET verifikasi = ?, catatan_admin = ? WHERE id_laporan = ?',
      [verifikasi, verifikasi === 'Tidak Valid' ? catatan_admin : '', id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ ok: false, message: 'Laporan tidak ditemukan.' });
    }
    return res.json({ ok: true, message: `Verifikasi laporan diubah menjadi "${verifikasi}".` });
  } catch (err) {
    return next(err);
  }
}

export async function deleteItem(req, res, next) {
  const conn = await pool.getConnection();
  try {
    const id = Number(req.params.id);
    await conn.beginTransaction();
    await conn.query('DELETE FROM klaim_barang WHERE id_laporan = ?', [id]);
    const [result] = await conn.query('DELETE FROM laporan_barang WHERE id_laporan = ?', [id]);
    if (result.affectedRows === 0) {
      await conn.rollback();
      return res.status(404).json({ ok: false, message: 'Laporan tidak ditemukan.' });
    }
    await conn.commit();
    return res.json({ ok: true, message: `Laporan ${formatKodeLaporan(id)} berhasil dihapus.` });
  } catch (err) {
    await conn.rollback().catch(() => {});
    return next(err);
  } finally {
    conn.release();
  }
}
