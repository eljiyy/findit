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

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || '').trim());
}

function sanitizeUser(row) {
  return {
    id: row.id,
    nim: row.nim,
    nama: row.nama,
    nohp: row.nohp || '',
    email: row.email || '',
    avatar_url: row.avatar_url || null,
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
      'SELECT id, nim, nama, email, nohp, avatar_url, password_hash, role FROM accounts WHERE LOWER(nim) = ? OR LOWER(email) = ? LIMIT 1',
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
    if (emailRaw && !isValidEmail(emailRaw)) {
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
      'INSERT INTO accounts (nim, nama, email, nohp, avatar_url, password_hash, role) VALUES (?, ?, ?, ?, NULL, ?, ?)',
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
      avatar_url: null,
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
      'SELECT id, nim, nama, email, nohp, avatar_url, role FROM accounts WHERE id = ? LIMIT 1',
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

export async function updateProfile(req, res, next) {
  const conn = await pool.getConnection();
  try {
    const [existingRows] = await conn.query(
      'SELECT id, nim, nama, email, nohp, avatar_url, role FROM accounts WHERE id = ? LIMIT 1',
      [req.user.id]
    );
    if (existingRows.length === 0) {
      return res.status(404).json({ ok: false, message: 'Akun tidak ditemukan.' });
    }
    const current = existingRows[0];

    const nama = String(req.body.nama ?? current.nama).trim();
    const nohp = String(req.body.nohp ?? current.nohp ?? '').trim();
    const email = String(req.body.email ?? current.email).trim().toLowerCase();

    if (nama.length < 2 || nama.length > 120) {
      return res.status(400).json({ ok: false, message: 'Nama lengkap wajib diisi (2–120 karakter).' });
    }
    if (!nohp || !isValidKontak(nohp)) {
      return res.status(400).json({ ok: false, message: 'Nomor HP harus berformat 08xx atau +62xx.' });
    }
    if (!email || !isValidEmail(email)) {
      return res.status(400).json({ ok: false, message: 'Format email Polibatam tidak valid.' });
    }

    const [dupEmail] = await conn.query(
      'SELECT id FROM accounts WHERE id <> ? AND LOWER(email) = ? LIMIT 1',
      [current.id, email]
    );
    if (dupEmail.length > 0) {
      return res.status(409).json({ ok: false, message: 'Email tersebut sudah digunakan oleh akun lain.' });
    }

    let nextAvatar = current.avatar_url || null;
    if (req.file) {
      nextAvatar = `/uploads/${req.file.filename}`;
    } else if (req.body.remove_avatar === 'true') {
      nextAvatar = null;
    }

    await conn.beginTransaction();
    await conn.query(
      'UPDATE accounts SET nama = ?, nohp = ?, email = ?, avatar_url = ? WHERE id = ?',
      [nama, nohp, email, nextAvatar, current.id]
    );

    const [pelRows] = await conn.query('SELECT id_pelapor FROM pelapor WHERE nim = ? LIMIT 1', [current.nim]);
    if (pelRows.length > 0) {
      await conn.query('UPDATE pelapor SET nama = ?, kontak = ? WHERE id_pelapor = ?', [
        nama,
        nohp || email,
        pelRows[0].id_pelapor,
      ]);
    } else {
      await conn.query('INSERT INTO pelapor (nama, nim, kontak) VALUES (?, ?, ?)', [
        nama,
        current.nim,
        nohp || email,
      ]);
    }

    // Keep user's claim display name & contact consistent
    await conn.query('UPDATE klaim_barang SET nama = ?, kontak = ? WHERE nim = ?', [
      nama,
      nohp || email,
      current.nim,
    ]);

    await conn.commit();

    const updatedUser = sanitizeUser({
      ...current,
      nama,
      nohp,
      email,
      avatar_url: nextAvatar,
    });
    const nextToken = signToken(updatedUser);

    return res.json({
      ok: true,
      message: 'Profil akun berhasil diperbarui.',
      data: { user: updatedUser, token: nextToken },
    });
  } catch (err) {
    await conn.rollback().catch(() => {});
    return next(err);
  } finally {
    conn.release();
  }
}

export async function updatePassword(req, res, next) {
  try {
    const currentPassword = String(req.body.currentPassword || '');
    const newPassword = String(req.body.newPassword || '');
    const confirmPassword = req.body.confirmPassword !== undefined ? String(req.body.confirmPassword) : null;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ ok: false, message: 'Kata sandi saat ini dan kata sandi baru wajib diisi.' });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ ok: false, message: 'Kata sandi baru minimal 6 karakter.' });
    }
    if (confirmPassword !== null && newPassword !== confirmPassword) {
      return res.status(400).json({ ok: false, message: 'Konfirmasi kata sandi baru tidak cocok.' });
    }

    const [rows] = await pool.query('SELECT id, password_hash FROM accounts WHERE id = ? LIMIT 1', [req.user.id]);
    if (rows.length === 0) {
      return res.status(404).json({ ok: false, message: 'Akun tidak ditemukan.' });
    }

    const matches = await bcrypt.compare(currentPassword, rows[0].password_hash);
    if (!matches) {
      return res.status(400).json({ ok: false, message: 'Kata sandi saat ini tidak sesuai.' });
    }

    const nextHash = await bcrypt.hash(newPassword, 10);
    await pool.query('UPDATE accounts SET password_hash = ? WHERE id = ?', [nextHash, req.user.id]);

    return res.json({ ok: true, message: 'Kata sandi berhasil diperbarui.' });
  } catch (err) {
    return next(err);
  }
}
