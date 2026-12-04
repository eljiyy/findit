import pool from '../config/db.js';
import { removeUploadFileSafe } from '../middlewares/uploadMiddleware.js';
import { parseJsonArraySafe, toSafeDateString, toSafeISOString } from '../utils/dataParsers.js';
import {
  CAMPUS_BUILDINGS,
  CAMPUS_SECURITY_WA,
  PRO13_STATUSES,
  PRO13_TIPES,
  PRO13_VERIF,
  isValidDateNotFuture,
  isValidKontak,
  maskContact,
  parsePositiveInt,
  sanitizeText,
  todayISO,
} from '../utils/validator.js';

export function formatKodeLaporan(id) {
  return `FND-${String(id).padStart(3, '0')}`;
}

function isReportOwner(row, sessionUser) {
  if (!sessionUser) return false;
  if (sessionUser.id_pelapor && Number(row.id_pelapor) === Number(sessionUser.id_pelapor)) {
    return true;
  }
  return Boolean(sessionUser.nim && row.pelapor_nim === sessionUser.nim);
}

async function getApprovedClaimItemIds(sessionUser) {
  if (!sessionUser || sessionUser.role === 'admin' || !sessionUser.nim) {
    return new Set();
  }
  const [rows] = await pool.query(
    "SELECT DISTINCT id_laporan FROM klaim_barang WHERE nim = ? AND status = 'Disetujui'",
    [sessionUser.nim]
  );
  return new Set(rows.map((r) => Number(r.id_laporan)));
}

export function mapRowToLaporanView(row, sessionUser, approvedItemIds = new Set()) {
  const isAdmin = sessionUser?.role === 'admin';
  const isOwner = isReportOwner(row, sessionUser);
  const hasApprovedClaim = approvedItemIds.has(Number(row.id_laporan));
  const canSeePrivate = isAdmin || isOwner || hasApprovedClaim;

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
    tanggal: toSafeDateString(row.tanggal, todayISO()),
    gedung: row.gedung,
    lokasi: row.lokasi,
    ciri: row.ciri,
    status: row.status,
    verifikasi: row.verifikasi,
    catatan_admin: row.catatan_admin || '',
    kontak: canSeePrivate ? row.kontak : maskContact(row.kontak),
    foto: row.foto || '/images/bgpoltek.jpeg',
    dibuat: toSafeISOString(row.dibuat, new Date().toISOString()),
    bukti_pertanyaan: parseJsonArraySafe(row.bukti_pertanyaan, []),
    kode_laporan: formatKodeLaporan(row.id_laporan),
    kategori_nama: row.nama_kategori || 'Lainnya',
    kategori_clay: row.clay_key || 'other',
    kontak_termasking: !canSeePrivate,
    kontak_disamarkan: !canSeePrivate,
    kontak_pos_keamanan: CAMPUS_SECURITY_WA,
    pelapor: canSeePrivate
      ? rawPelapor
      : {
          ...rawPelapor,
          nama: rawPelapor.nim === '0000000001' ? 'Petugas Keamanan Kampus' : 'Mahasiswa Polibatam',
          nim: '••••••••••',
          kontak: maskContact(rawPelapor.kontak),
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
    const { statusTab = '', status = '', location = '', categories = '', q = '' } = req.query;
    const where = [];
    const params = [];

    if (statusTab === 'hilang') {
      where.push("l.tipe = 'Hilang' AND l.status NOT IN ('Dikembalikan', 'Ditutup')");
    } else if (statusTab === 'ditemukan') {
      where.push("l.tipe = 'Ditemukan' AND l.status NOT IN ('Dikembalikan', 'Ditutup')");
    } else if (statusTab === 'selesai') {
      where.push("l.status IN ('Dikembalikan', 'Ditutup')");
    }

    if (status && PRO13_STATUSES.has(String(status))) {
      where.push('l.status = ?');
      params.push(String(status));
    }

    if (location === 'utama') {
      where.push("l.gedung = 'Gedung Utama'");
    } else if (location === 'tekno') {
      where.push("l.gedung = 'Techno'");
    } else if (location === 'ta') {
      where.push("l.gedung = 'TA'");
    } else if (location === 'parkir') {
      where.push('LOWER(l.lokasi) LIKE ?');
      params.push('%parkir%');
    } else if (location === 'kantin') {
      where.push('LOWER(l.lokasi) LIKE ?');
      params.push('%kantin%');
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

    const search = sanitizeText(q, 100).toLowerCase();
    if (search) {
      const like = `%${search}%`;
      where.push(
        "(LOWER(CONCAT('FND-', LPAD(l.id_laporan, 3, '0'))) LIKE ? OR LOWER(l.nama_barang) LIKE ? OR LOWER(k.nama_kategori) LIKE ? OR LOWER(l.gedung) LIKE ? OR LOWER(l.lokasi) LIKE ? OR LOWER(l.ciri) LIKE ?)"
      );
      params.push(like, like, like, like, like, like);
    }

    const sql = `${JOIN_SELECT} ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY l.tanggal DESC, l.id_laporan DESC`;
    const [rows] = await pool.query(sql, params);
    const approvedItemIds = await getApprovedClaimItemIds(req.user);
    const items = rows.map((row) => mapRowToLaporanView(row, req.user, approvedItemIds));

    return res.json({ ok: true, data: items });
  } catch (err) {
    return next(err);
  }
}

export async function getItemById(req, res, next) {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      return res.status(400).json({ ok: false, message: 'ID tidak valid.' });
    }
    const [rows] = await pool.query(`${JOIN_SELECT} WHERE l.id_laporan = ? LIMIT 1`, [id]);
    if (rows.length === 0) {
      return res.status(404).json({ ok: false, message: 'Laporan tidak ditemukan.' });
    }
    const approvedItemIds = await getApprovedClaimItemIds(req.user);
    return res.json({ ok: true, data: mapRowToLaporanView(rows[0], req.user, approvedItemIds) });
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

async function validateAndCleanLaporanPayload(body) {
  const tipe = sanitizeText(body.tipe, 20);
  const id_kategori = Number(body.id_kategori);
  const nama_barang = sanitizeText(body.nama_barang, 160);
  const gedung = sanitizeText(body.gedung, 40);
  const lokasi = sanitizeText(body.lokasi, 180);
  const ciri = sanitizeText(body.ciri, 1000);
  const kontak = sanitizeText(body.kontak, 150);
  const status = body.status !== undefined && body.status !== '' ? sanitizeText(body.status, 30) : '';

  if (!PRO13_TIPES.has(tipe)) return { error: 'Tipe laporan wajib dipilih (Hilang atau Ditemukan).' };
  if (!Number.isInteger(id_kategori) || id_kategori <= 0) return { error: 'Kategori barang wajib dipilih.' };

  const [katRows] = await pool.query('SELECT id_kategori FROM kategori_barang WHERE id_kategori = ? LIMIT 1', [
    id_kategori,
  ]);
  if (katRows.length === 0) return { error: 'Kategori barang tidak ditemukan.' };
  if (nama_barang.length < 2) return { error: 'Nama barang wajib diisi minimal 2 karakter.' };

  const dateCheck = isValidDateNotFuture(body.tanggal);
  if (!dateCheck.ok) return { error: dateCheck.message };

  if (!CAMPUS_BUILDINGS.has(gedung)) return { error: 'Gedung Polibatam tidak valid.' };
  if (lokasi.length < 2) return { error: 'Lokasi spesifik wajib diisi.' };
  if (ciri.length < 5) return { error: 'Ciri-ciri fisik barang wajib diisi (minimal 5 karakter).' };
  if (!isValidKontak(kontak)) {
    return { error: 'Kontak wajib valid: gunakan nomor HP Indonesia (08xx / 628xx) atau email.' };
  }
  if (status && !PRO13_STATUSES.has(status)) {
    return { error: 'Status laporan harus salah satu dari: Aktif, Cocok/Ditemukan, Dikembalikan, atau Ditutup.' };
  }

  return {
    error: '',
    cleaned: {
      tipe,
      id_kategori,
      nama_barang,
      tanggal: dateCheck.date,
      gedung,
      lokasi,
      ciri,
      kontak,
      status,
    },
  };
}

export async function createItem(req, res, next) {
  try {
    const { error, cleaned } = await validateAndCleanLaporanPayload(req.body);
    if (error) {
      if (req.file) await removeUploadFileSafe(`/uploads/${req.file.filename}`);
      return res.status(400).json({ ok: false, message: error });
    }

    let idPelapor = Number(req.body.id_pelapor || 0);
    if (req.user.role === 'admin' && Number.isInteger(idPelapor) && idPelapor > 0) {
      const [pCheck] = await pool.query('SELECT id_pelapor FROM pelapor WHERE id_pelapor = ? LIMIT 1', [idPelapor]);
      if (pCheck.length === 0) {
        if (req.file) await removeUploadFileSafe(`/uploads/${req.file.filename}`);
        return res.status(400).json({ ok: false, message: 'Data pelapor tidak ditemukan.' });
      }
    } else {
      const [pOwn] = await pool.query('SELECT id_pelapor FROM pelapor WHERE nim = ? LIMIT 1', [req.user.nim]);
      if (pOwn.length > 0) {
        idPelapor = pOwn[0].id_pelapor;
      } else {
        const [insPel] = await pool.query('INSERT INTO pelapor (nama, nim, kontak) VALUES (?, ?, ?)', [
          sanitizeText(req.user.nama, 120),
          sanitizeText(req.user.nim, 30),
          sanitizeText(req.user.nohp || req.user.email || cleaned.kontak, 150),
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
        cleaned.id_kategori,
        idPelapor,
        cleaned.tipe,
        cleaned.nama_barang,
        cleaned.tanggal,
        cleaned.gedung,
        cleaned.lokasi,
        cleaned.ciri,
        cleaned.kontak,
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
    if (req.file) await removeUploadFileSafe(`/uploads/${req.file.filename}`);
    return next(err);
  }
}

export async function updateItem(req, res, next) {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      if (req.file) await removeUploadFileSafe(`/uploads/${req.file.filename}`);
      return res.status(400).json({ ok: false, message: 'ID tidak valid.' });
    }

    const [existingRows] = await pool.query(`${JOIN_SELECT} WHERE l.id_laporan = ? LIMIT 1`, [id]);
    if (existingRows.length === 0) {
      if (req.file) await removeUploadFileSafe(`/uploads/${req.file.filename}`);
      return res.status(404).json({ ok: false, message: 'Laporan tidak ditemukan.' });
    }
    const existing = existingRows[0];
    const isAdmin = req.user.role === 'admin';
    if (!isAdmin && !isReportOwner(existing, req.user)) {
      if (req.file) await removeUploadFileSafe(`/uploads/${req.file.filename}`);
      return res.status(403).json({ ok: false, message: 'Anda hanya dapat mengubah laporan milik Anda sendiri.' });
    }
    if (!isAdmin && (existing.status === 'Dikembalikan' || existing.status === 'Ditutup')) {
      if (req.file) await removeUploadFileSafe(`/uploads/${req.file.filename}`);
      return res.status(400).json({
        ok: false,
        message: 'Laporan yang sudah selesai (Dikembalikan atau Ditutup) tidak dapat diubah.',
      });
    }

    const { error, cleaned } = await validateAndCleanLaporanPayload(req.body);
    if (error) {
      if (req.file) await removeUploadFileSafe(`/uploads/${req.file.filename}`);
      return res.status(400).json({ ok: false, message: error });
    }

    let idPelapor = existing.id_pelapor;
    if (isAdmin && Number.isInteger(Number(req.body.id_pelapor)) && Number(req.body.id_pelapor) > 0) {
      const [pCheck] = await pool.query('SELECT id_pelapor FROM pelapor WHERE id_pelapor = ? LIMIT 1', [
        Number(req.body.id_pelapor),
      ]);
      if (pCheck.length > 0) idPelapor = Number(req.body.id_pelapor);
    }

    let nextFoto = existing.foto;
    let oldUploadToRemove = null;
    if (req.file) {
      nextFoto = `/uploads/${req.file.filename}`;
      if (existing.foto && existing.foto.startsWith('/uploads/')) {
        oldUploadToRemove = existing.foto;
      }
    } else if (req.body.remove_foto === 'true') {
      nextFoto = '/images/bgpoltek.jpeg';
      if (existing.foto && existing.foto.startsWith('/uploads/')) {
        oldUploadToRemove = existing.foto;
      }
    }

    const nextStatus = cleaned.status || existing.status;
    const resetVerif = !isAdmin;

    await pool.query(
      `UPDATE laporan_barang
       SET id_kategori = ?, id_pelapor = ?, tipe = ?, nama_barang = ?, tanggal = ?, gedung = ?, lokasi = ?, ciri = ?, status = ?, kontak = ?, foto = ?,
           verifikasi = ?, catatan_admin = ?
       WHERE id_laporan = ?`,
      [
        cleaned.id_kategori,
        idPelapor,
        cleaned.tipe,
        cleaned.nama_barang,
        cleaned.tanggal,
        cleaned.gedung,
        cleaned.lokasi,
        cleaned.ciri,
        nextStatus,
        cleaned.kontak,
        nextFoto,
        resetVerif ? 'Menunggu' : existing.verifikasi,
        resetVerif ? '' : existing.catatan_admin || '',
        id,
      ]
    );

    if (oldUploadToRemove) {
      await removeUploadFileSafe(oldUploadToRemove);
    }

    const [rows] = await pool.query(`${JOIN_SELECT} WHERE l.id_laporan = ? LIMIT 1`, [id]);
    return res.json({
      ok: true,
      message: 'Perubahan laporan berhasil disimpan.',
      data: mapRowToLaporanView(rows[0], req.user),
    });
  } catch (err) {
    if (req.file) await removeUploadFileSafe(`/uploads/${req.file.filename}`);
    return next(err);
  }
}

export async function updateItemStatus(req, res, next) {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      return res.status(400).json({ ok: false, message: 'ID tidak valid.' });
    }
    const status = sanitizeText(req.body.status, 30);
    if (!PRO13_STATUSES.has(status)) {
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
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      return res.status(400).json({ ok: false, message: 'ID tidak valid.' });
    }
    const verifikasi = sanitizeText(req.body.verifikasi, 30);
    const catatan_admin = sanitizeText(req.body.catatan_admin, 255);
    if (!PRO13_VERIF.has(verifikasi)) {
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
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      return res.status(400).json({ ok: false, message: 'ID tidak valid.' });
    }

    const [existingRows] = await conn.query(
      `SELECT l.id_laporan, l.id_pelapor, l.foto, p.nim AS pelapor_nim
       FROM laporan_barang l
       JOIN pelapor p ON p.id_pelapor = l.id_pelapor
       WHERE l.id_laporan = ?
       LIMIT 1`,
      [id]
    );
    if (existingRows.length === 0) {
      return res.status(404).json({ ok: false, message: 'Laporan tidak ditemukan.' });
    }

    const existing = existingRows[0];
    const isAdmin = req.user.role === 'admin';
    if (!isAdmin && !isReportOwner(existing, req.user)) {
      return res.status(403).json({
        ok: false,
        message: 'Anda hanya dapat menghapus laporan milik Anda sendiri.',
      });
    }

    const [claimFiles] = await conn.query(
      'SELECT lampiran_url FROM klaim_barang WHERE id_laporan = ? AND lampiran_url IS NOT NULL',
      [id]
    );
    const orphanUploads = [
      existing.foto,
      ...claimFiles.map((c) => c.lampiran_url),
    ].filter((u) => typeof u === 'string' && u.startsWith('/uploads/'));

    await conn.beginTransaction();
    await conn.query('DELETE FROM klaim_barang WHERE id_laporan = ?', [id]);
    const [result] = await conn.query('DELETE FROM laporan_barang WHERE id_laporan = ?', [id]);
    if (result.affectedRows === 0) {
      await conn.rollback();
      return res.status(404).json({ ok: false, message: 'Laporan tidak ditemukan.' });
    }
    await conn.commit();

    await Promise.all(orphanUploads.map((u) => removeUploadFileSafe(u)));

    return res.json({ ok: true, message: `Laporan ${formatKodeLaporan(id)} berhasil dihapus.` });
  } catch (err) {
    await conn.rollback().catch(() => {});
    return next(err);
  } finally {
    conn.release();
  }
}
