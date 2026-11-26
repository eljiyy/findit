import bcrypt from 'bcryptjs';
import pool from '../config/db.js';
import { signToken } from '../middlewares/authMiddleware.js';

export function isValidKontak(value) {
  const v = String(value || '').trim();
  if (!v) return false;
  const cleanPhone = v.replace(/[\s-]/g, '');
  const isPhone = /^(\+62|62|0)8[0-9]{8,12}$/.test(cleanPhone);
  const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
  return isPhone || isEmail;
}

function sanitizeUser(row) {
  return {
    id: row.id,
    nim: row.nim,
    nama: row.nama,
    nohp: row.nohp || '',
    email: row.email || '',
    role: row.role,
  };
}

export async function login(req, res, next) {
  try {
    const credential = String(req.body.credential ?? req.body.nimOrEmail ?? '').trim();
    const password = String(req.body.password ?? '');
    const expectedRole = req.body.role ?? req.body.expectedRole;

    if (!credential || !password) {
      return res.status(400).json({ ok: false, message: 'NIM/Username dan kata sandi wajib diisi.' });
    }

    const key = credential.toLowerCase();
    const [rows] = await pool.query(
      'SELECT id, nim, nama, email, nohp, password_hash, role FROM accounts WHERE LOWER(nim) = ? OR LOWER(email) = ? LIMIT 1',
      [key, key]
    );

    const acc = rows[0];
    if (!acc) {
      return res.status(401).json({ ok: false, message: 'NIM/Username atau kata sandi tidak sesuai.' });
    }

    const passwordOk = await bcrypt.compare(password, acc.password_hash);
    if (!passwordOk) {
      return res.status(401).json({ ok: false, message: 'NIM/Username atau kata sandi tidak sesuai.' });
    }

    if (expectedRole && acc.role !== expectedRole) {
      return res.status(403).json({
        ok: false,
        message:
          expectedRole === 'admin'
            ? 'Akun ini bukan akun Pos Keamanan. Gunakan tab Mahasiswa.'
            : 'Akun Pos Keamanan harus masuk melalui tab Admin / Keamanan.',
      });
    }

    // Ensure matching pelapor row exists
    const [pelRows] = await pool.query('SELECT id_pelapor FROM pelapor WHERE nim = ? LIMIT 1', [acc.nim]);
    if (pelRows.length === 0) {
      await pool.query('INSERT INTO pelapor (nama, nim, kontak) VALUES (?, ?, ?)', [
        acc.nama,
        acc.nim,
        acc.nohp || acc.email,
      ]);
    }

    const user = sanitizeUser(acc);
    const token = signToken(user);

    return res.json({
      ok: true,
      message: `Selamat datang, ${acc.nama} (${acc.role === 'admin' ? 'Petugas' : 'Mahasiswa'}).`,
      data: { token, user },
    });
  } catch (err) {
    return next(err);
  }
}

export async function register(req, res, next) {
  const conn = await pool.getConnection();
  try {
    const nama = String(req.body.nama || '').trim();
    const nim = String(req.body.nim || '').trim();
    const nohp = String(req.body.nohp || '').trim();
    const emailRaw = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!nama || !nim || !nohp || !password) {
      return res.status(400).json({
        ok: false,
        message: 'Nama lengkap, NIM, nomor HP, dan kata sandi wajib diisi.',
      });
    }
    if (!/^[A-Za-z0-9.-]{5,20}$/.test(nim)) {
      return res.status(400).json({ ok: false, message: 'Format NIM tidak valid.' });
    }
    if (!isValidKontak(nohp)) {
      return res.status(400).json({ ok: false, message: 'Nomor HP harus berformat 08xx atau +62xx.' });
    }
    if (emailRaw && !isValidKontak(emailRaw)) {
      return res.status(400).json({ ok: false, message: 'Format email tidak valid.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ ok: false, message: 'Kata sandi minimal 6 karakter.' });
    }

    const finalEmail = emailRaw || `${nim}@students.polibatam.ac.id`;

    const [dup] = await conn.query(
      'SELECT id FROM accounts WHERE LOWER(nim) = ? OR LOWER(email) = ? LIMIT 1',
      [nim.toLowerCase(), finalEmail]
    );
    if (dup.length > 0) {
      return res.status(409).json({
        ok: false,
        message: `NIM ${nim} atau email sudah terdaftar. Silakan masuk.`,
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    await conn.beginTransaction();
    const [accRes] = await conn.query(
      'INSERT INTO accounts (nim, nama, email, nohp, password_hash, role) VALUES (?, ?, ?, ?, ?, ?)',
      [nim, nama, finalEmail, nohp, passwordHash, 'mahasiswa']
    );

    const [pelExisting] = await conn.query('SELECT id_pelapor FROM pelapor WHERE nim = ? LIMIT 1', [nim]);
    if (pelExisting.length === 0) {
      await conn.query('INSERT INTO pelapor (nama, nim, kontak) VALUES (?, ?, ?)', [nama, nim, nohp]);
    }
    await conn.commit();

    const user = {
      id: accRes.insertId,
      nim,
      nama,
      nohp,
      email: finalEmail,
      role: 'mahasiswa',
    };
    const token = signToken(user);

    return res.status(201).json({
      ok: true,
      message: 'Registrasi berhasil! Anda masuk sebagai Mahasiswa.',
      data: { token, user },
    });
  } catch (err) {
    await conn.rollback().catch(() => {});
    return next(err);
  } finally {
    conn.release();
  }
}

export async function me(req, res, next) {
  try {
    const [rows] = await pool.query(
      'SELECT id, nim, nama, email, nohp, role FROM accounts WHERE id = ? LIMIT 1',
      [req.user.id]
    );
    if (rows.length === 0) {
      return res.status(401).json({ ok: false, message: 'Akun tidak ditemukan.' });
    }
    return res.json({ ok: true, data: { user: sanitizeUser(rows[0]) } });
  } catch (err) {
    return next(err);
  }
}
