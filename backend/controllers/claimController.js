import pool from '../config/db.js';
import { parseJsonArraySafe, parseJsonSafe, toSafeISOString } from '../utils/dataParsers.js';

const CEK_KOSONG = { ktm: false, foto: false, waktu: false, saksi: false };

export function formatKodeKlaim(id) {
  return `CLM-${String(id).padStart(3, '0')}`;
}

export function estimateMatchScore(jawaban, hasLampiran) {
  const detail = (jawaban || []).reduce(
    (sum, a) => sum + Math.min(String(a.jawaban || '').trim().length, 60) / 60,
    0
  );
  return Math.min(97, Math.round(45 + detail * 12 + (hasLampiran ? 15 : 0)));
}

function mapClaimRow(row) {
  const parsedCek = parseJsonSafe(row.cek, CEK_KOSONG);
  return {
    id_klaim: row.id_klaim,
    kode: row.kode || formatKodeKlaim(row.id_klaim),
    id_laporan: row.id_laporan,
    nim: row.nim,
    nama: row.nama,
    kontak: row.kontak || '',
    jawaban: parseJsonArraySafe(row.jawaban, []),
    lampiran: row.lampiran || undefined,
    lampiran_url: row.lampiran_url || undefined,
    diajukan: toSafeISOString(row.diajukan, new Date().toISOString()),
    status: row.status || 'Menunggu',
    skor: Number(row.skor ?? 50),
    cek: {
      ktm: Boolean(parsedCek?.ktm),
      foto: Boolean(parsedCek?.foto),
      waktu: Boolean(parsedCek?.waktu),
      saksi: Boolean(parsedCek?.saksi),
    },
    catatan: row.catatan || undefined,
    diputuskan: toSafeISOString(row.diputuskan, undefined),
  };
}

export async function listClaims(req, res, next) {
  try {
    const isAdmin = req.user.role === 'admin';
    const [rows] = isAdmin
      ? await pool.query('SELECT * FROM klaim_barang ORDER BY diajukan DESC, id_klaim DESC')
      : await pool.query('SELECT * FROM klaim_barang WHERE nim = ? ORDER BY diajukan DESC, id_klaim DESC', [
          req.user.nim,
        ]);
    return res.json({ ok: true, data: rows.map(mapClaimRow) });
  } catch (err) {
    return next(err);
  }
}

export async function createClaim(req, res, next) {
  const conn = await pool.getConnection();
  try {
    const id_laporan = Number(req.body.id_laporan);
    if (!id_laporan) {
      return res.status(400).json({ ok: false, message: 'ID laporan wajib diisi.' });
    }

    const [repRows] = await conn.query(
      `SELECT l.id_laporan, l.status, p.nim AS pelapor_nim
       FROM laporan_barang l
       JOIN pelapor p ON p.id_pelapor = l.id_pelapor
       WHERE l.id_laporan = ? LIMIT 1`,
      [id_laporan]
    );
    if (repRows.length === 0) {
      return res.status(404).json({ ok: false, message: 'Laporan barang tidak ditemukan.' });
    }
    if (req.user.role !== 'admin' && repRows[0].pelapor_nim === req.user.nim) {
      return res.status(400).json({ ok: false, message: 'Anda tidak dapat mengajukan klaim pada laporan Anda sendiri.' });
    }
    if (repRows[0].status === 'Dikembalikan' || repRows[0].status === 'Ditutup') {
      return res.status(400).json({ ok: false, message: 'Laporan ini sudah selesai dan tidak menerima klaim baru.' });
    }

    const [dupPending] = await conn.query(
      "SELECT id_klaim, kode FROM klaim_barang WHERE id_laporan = ? AND nim = ? AND status = 'Menunggu' LIMIT 1",
      [id_laporan, req.user.nim]
    );
    if (dupPending.length > 0) {
      return res.status(409).json({
        ok: false,
        message: `Anda sudah memiliki klaim aktif (${dupPending[0].kode}) yang menunggu verifikasi untuk barang ini.`,
      });
    }

    const rawJawaban = parseJsonSafe(req.body.jawaban, []);
    if (!Array.isArray(rawJawaban) || rawJawaban.length === 0) {
      return res.status(400).json({ ok: false, message: 'Jawaban verifikasi wajib diisi.' });
    }

    const jawaban = rawJawaban.map((item) => ({
      pertanyaan: String(item.pertanyaan || '').trim(),
      jawaban: String(item.jawaban || '').trim(),
    }));
    if (jawaban.some((a) => a.jawaban.length < 3)) {
      return res.status(400).json({ ok: false, message: 'Setiap jawaban wajib diisi minimal 3 karakter.' });
    }

    const lampiran = req.file ? req.file.originalname : null;
    const lampiranUrl = req.file ? `/uploads/${req.file.filename}` : null;
    const skor = estimateMatchScore(jawaban, Boolean(lampiran));
    const kontak = req.user.nohp || req.user.email || '';

    await conn.beginTransaction();
    const [ins] = await conn.query(
      `INSERT INTO klaim_barang
       (kode, id_laporan, nim, nama, kontak, jawaban, lampiran, lampiran_url, diajukan, status, skor, cek)
       VALUES ('CLM-000', ?, ?, ?, ?, ?, ?, ?, NOW(), 'Menunggu', ?, ?)`,
      [
        id_laporan,
        req.user.nim,
        req.user.nama,
        kontak,
        JSON.stringify(jawaban),
        lampiran,
        lampiranUrl,
        skor,
        JSON.stringify(CEK_KOSONG),
      ]
    );
    const kode = formatKodeKlaim(ins.insertId);
    await conn.query('UPDATE klaim_barang SET kode = ? WHERE id_klaim = ?', [kode, ins.insertId]);
    await conn.commit();

    const [rows] = await pool.query('SELECT * FROM klaim_barang WHERE id_klaim = ? LIMIT 1', [ins.insertId]);
    return res.status(201).json({
      ok: true,
      message: `Klaim ${kode} berhasil diajukan.`,
      data: mapClaimRow(rows[0]),
    });
  } catch (err) {
    await conn.rollback().catch(() => {});
    return next(err);
  } finally {
    conn.release();
  }
}

export async function updateClaimChecklist(req, res, next) {
  try {
    const id = Number(req.params.id);
    const rawCek = req.body.cek || {};
    const cek = {
      ktm: Boolean(rawCek.ktm),
      foto: Boolean(rawCek.foto),
      waktu: Boolean(rawCek.waktu),
      saksi: Boolean(rawCek.saksi),
    };

    const [result] = await pool.query('UPDATE klaim_barang SET cek = ? WHERE id_klaim = ?', [
      JSON.stringify(cek),
      id,
    ]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ ok: false, message: 'Klaim tidak ditemukan.' });
    }
    return res.json({ ok: true, message: 'Checklist verifikasi diperbarui.', data: { cek } });
  } catch (err) {
    return next(err);
  }
}

export async function decideClaim(req, res, next) {
  const conn = await pool.getConnection();
  try {
    const id = Number(req.params.id);
    const decision = String(req.body.decision || '');
    const reason = String(req.body.reason || '').trim();

    if (!['approve', 'reject'].includes(decision)) {
      return res.status(400).json({ ok: false, message: 'Keputusan harus approve atau reject.' });
    }

    await conn.beginTransaction();
    const [claimRows] = await conn.query('SELECT * FROM klaim_barang WHERE id_klaim = ? FOR UPDATE', [id]);
    if (claimRows.length === 0) {
      await conn.rollback();
      return res.status(404).json({ ok: false, message: 'Klaim tidak ditemukan.' });
    }
    const claim = claimRows[0];

    if (decision === 'reject') {
      await conn.query(
        "UPDATE klaim_barang SET status = 'Ditolak', catatan = ?, diputuskan = NOW() WHERE id_klaim = ?",
        [reason || null, id]
      );
      await conn.commit();
      return res.json({ ok: true, message: `Klaim ${claim.kode} ditolak.` });
    }

    await conn.query("UPDATE klaim_barang SET status = 'Disetujui', diputuskan = NOW() WHERE id_klaim = ?", [id]);
    await conn.query(
      "UPDATE klaim_barang SET status = 'Ditolak', catatan = 'Barang telah diserahkan ke pengklaim lain.', diputuskan = NOW() WHERE id_laporan = ? AND id_klaim <> ? AND status = 'Menunggu'",
      [claim.id_laporan, id]
    );
    await conn.query("UPDATE laporan_barang SET status = 'Dikembalikan' WHERE id_laporan = ?", [claim.id_laporan]);
    await conn.commit();

    return res.json({ ok: true, message: `Klaim ${claim.kode} disetujui dan barang diserahkan.` });
  } catch (err) {
    await conn.rollback().catch(() => {});
    return next(err);
  } finally {
    conn.release();
  }
}
