import bcrypt from 'bcryptjs';
import pool from '../config/db.js';
import { signToken } from '../middlewares/authMiddleware.js';
import { removeUploadFileSafe } from '../middlewares/uploadMiddleware.js';
import {
  isValidEmail,
  isValidIndoPhone,
  isValidKontak,
  sanitizeText,
} from '../utils/validator.js';

export { isValidKontak };

// Precomputed valid bcrypt hash used to equalize response timing when an account does not exist
const DUMMY_BCRYPT_HASH = '$2a$10$KI.Ru1UxiO0KdBVXrItbbubLt8M/OHKntBd73OVhGj.lalpIoaFIe';

function sanitizeUser(row, idPelapor = null) {
  return {
    id: row.id,
    id_pelapor: idPelapor ?? row.id_pelapor ?? null,
    nim: row.nim,
    nama: row.nama,
    nohp: row.nohp || '',
    email: row.email || '',
    avatar_url: row.avatar_url || null,
    role: row.role,
  };
}

async function resolveOrCreatePelaporId(connOrPool, acc) {
  const [pelRows] = await connOrPool.query('SELECT id_pelapor FROM pelapor WHERE nim = ? LIMIT 1', [acc.nim]);
  if (pelRows.length > 0) return pelRows[0].id_pelapor;
  const [ins] = await connOrPool.query('INSERT INTO pelapor (nama, nim, kontak) VALUES (?, ?, ?)', [
    acc.nama,
    acc.nim,
    acc.nohp || acc.email || '-',
  ]);
  return ins.insertId;
}

export async function login(req, res, next) {
  try {
    const credential = sanitizeText(req.body.credential ?? req.body.nimOrEmail ?? '', 150);
    const password = String(req.body.password ?? '');
    const expectedRole = req.body.role ?? req.body.expectedRole;

    if (!credential || !password) {
      return res.status(400).json({ ok: false, message: 'NIM/Email dan kata sandi wajib diisi.' });
    }

    const key = credential.toLowerCase();
    const [rows] = await pool.query(
      'SELECT id, nim, nama, email, nohp, avatar_url, password_hash, role FROM accounts WHERE LOWER(nim) = ? OR LOWER(email) = ? LIMIT 1',
      [key, key]
    );

    const acc = rows[0];
    const hashToCompare = acc ? acc.password_hash : DUMMY_BCRYPT_HASH;
    const passwordOk = await bcrypt.compare(password, hashToCompare);

    // Anti-enumeration: identical generic 401 message whether account exists or password mismatches
    if (!acc || !passwordOk) {
      return res.status(401).json({ ok: false, message: 'NIM/Email atau kata sandi salah.' });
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

    const idPelapor = await resolveOrCreatePelaporId(pool, acc);
    const user = sanitizeUser(acc, idPelapor);
    const token = signToken(user);

    return res.json({
      ok: true,
      message: `Selamat datang, ${user.nama} (${user.role === 'admin' ? 'Petugas' : 'Mahasiswa'}).`,
      data: { token, user },
    });
  } catch (err) {
    return next(err);
  }
}

export async function register(req, res, next) {
  const conn = await pool.getConnection();
  try {
    const nama = sanitizeText(req.body.nama, 120);
    const nim = sanitizeText(req.body.nim, 30);
    const nohp = sanitizeText(req.body.nohp, 30);
    const emailRaw = sanitizeText(req.body.email, 150).toLowerCase();
    const password = String(req.body.password || '');

    if (!nama || !nim || !nohp || !password) {
      return res.status(400).json({
        ok: false,
        message: 'Nama lengkap, NIM, nomor HP, dan kata sandi wajib diisi.',
      });
    }
    if (nama.length < 2) {
      return res.status(400).json({ ok: false, message: 'Nama lengkap minimal 2 karakter.' });
    }
    if (!/^[A-Za-z0-9.-]{5,20}$/.test(nim)) {
      return res.status(400).json({ ok: false, message: 'Format NIM tidak valid.' });
    }
    if (!isValidIndoPhone(nohp)) {
      return res.status(400).json({ ok: false, message: 'Nomor HP harus berformat 08xx atau 628xx (10–14 digit).' });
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
    // Always enforce role = 'mahasiswa' on public registration (ignore any req.body.role)
    const [accRes] = await conn.query(
      'INSERT INTO accounts (nim, nama, email, nohp, avatar_url, password_hash, role) VALUES (?, ?, ?, ?, NULL, ?, ?)',
      [nim, nama, finalEmail, nohp, passwordHash, 'mahasiswa']
    );

    const idPelapor = await resolveOrCreatePelaporId(conn, { nama, nim, nohp, email: finalEmail });
    await conn.commit();

    const user = sanitizeUser(
      {
        id: accRes.insertId,
        nim,
        nama,
        nohp,
        email: finalEmail,
        avatar_url: null,
        role: 'mahasiswa',
      },
      idPelapor
    );
    const token = signToken(user);

    return res.status(201).json({
      ok: true,
      message: 'Registrasi berhasil! Anda masuk sebagai Mahasiswa.',
      data: { token, user },
    });
  } catch (err) {
    await conn.rollback().catch(() => {});
    if (err?.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ ok: false, message: 'NIM atau email sudah terdaftar.' });
    }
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
    const idPelapor = await resolveOrCreatePelaporId(pool, rows[0]);
    return res.json({ ok: true, data: { user: sanitizeUser(rows[0], idPelapor) } });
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
      if (req.file) await removeUploadFileSafe(`/uploads/${req.file.filename}`);
      return res.status(404).json({ ok: false, message: 'Akun tidak ditemukan.' });
    }
    const current = existingRows[0];

    // Never allow req.body.role, req.body.nim, or req.body.id to be modified (anti-privilege-escalation)
    const nama = sanitizeText(req.body.nama ?? current.nama, 120);
    const nohp = sanitizeText(req.body.nohp ?? current.nohp ?? '', 30);
    const email = sanitizeText(req.body.email ?? current.email, 150).toLowerCase();

    if (nama.length < 2 || nama.length > 120) {
      if (req.file) await removeUploadFileSafe(`/uploads/${req.file.filename}`);
      return res.status(400).json({ ok: false, message: 'Nama lengkap wajib diisi (2–120 karakter).' });
    }
    if (!nohp || !isValidIndoPhone(nohp)) {
      if (req.file) await removeUploadFileSafe(`/uploads/${req.file.filename}`);
      return res.status(400).json({ ok: false, message: 'Nomor HP harus berformat 08xx atau 628xx (10–14 digit).' });
    }
    if (!email || !isValidEmail(email)) {
      if (req.file) await removeUploadFileSafe(`/uploads/${req.file.filename}`);
      return res.status(400).json({ ok: false, message: 'Format email Polibatam tidak valid.' });
    }

    const [dupEmail] = await conn.query(
      'SELECT id FROM accounts WHERE id <> ? AND LOWER(email) = ? LIMIT 1',
      [current.id, email]
    );
    if (dupEmail.length > 0) {
      if (req.file) await removeUploadFileSafe(`/uploads/${req.file.filename}`);
      return res.status(409).json({ ok: false, message: 'Email tersebut sudah digunakan oleh akun lain.' });
    }

    let nextAvatar = current.avatar_url || null;
    let oldAvatarToDelete = null;
    if (req.file) {
      nextAvatar = `/uploads/${req.file.filename}`;
      if (current.avatar_url && current.avatar_url.startsWith('/uploads/')) {
        oldAvatarToDelete = current.avatar_url;
      }
    } else if (req.body.remove_avatar === 'true') {
      nextAvatar = null;
      if (current.avatar_url && current.avatar_url.startsWith('/uploads/')) {
        oldAvatarToDelete = current.avatar_url;
      }
    }

    await conn.beginTransaction();
    await conn.query(
      'UPDATE accounts SET nama = ?, nohp = ?, email = ?, avatar_url = ? WHERE id = ?',
      [nama, nohp, email, nextAvatar, current.id]
    );

    let idPelapor = null;
    const [pelRows] = await conn.query('SELECT id_pelapor FROM pelapor WHERE nim = ? LIMIT 1', [current.nim]);
    if (pelRows.length > 0) {
      idPelapor = pelRows[0].id_pelapor;
      await conn.query('UPDATE pelapor SET nama = ?, kontak = ? WHERE id_pelapor = ?', [
        nama,
        nohp || email,
        idPelapor,
      ]);
    } else {
      const [insPel] = await conn.query('INSERT INTO pelapor (nama, nim, kontak) VALUES (?, ?, ?)', [
        nama,
        current.nim,
        nohp || email,
      ]);
      idPelapor = insPel.insertId;
    }

    await conn.query('UPDATE klaim_barang SET nama = ?, kontak = ? WHERE nim = ?', [
      nama,
      nohp || email,
      current.nim,
    ]);

    await conn.commit();

    if (oldAvatarToDelete) {
      await removeUploadFileSafe(oldAvatarToDelete);
    }

    const updatedUser = sanitizeUser(
      {
        ...current,
        nama,
        nohp,
        email,
        avatar_url: nextAvatar,
      },
      idPelapor
    );
    const nextToken = signToken(updatedUser);

    return res.json({
      ok: true,
      message: 'Profil akun berhasil diperbarui.',
      data: { user: updatedUser, token: nextToken },
    });
  } catch (err) {
    await conn.rollback().catch(() => {});
    if (req.file) await removeUploadFileSafe(`/uploads/${req.file.filename}`);
    if (err?.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ ok: false, message: 'Email tersebut sudah digunakan oleh akun lain.' });
    }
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
