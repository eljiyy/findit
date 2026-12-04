import jwt from 'jsonwebtoken';

function getJwtSecret() {
  return process.env.JWT_SECRET || 'findit_polibatam_pro13_jwt_secret_2026';
}

export function signToken(user) {
  return jwt.sign(
    {
      id: user.id,
      id_pelapor: user.id_pelapor ?? null,
      nim: user.nim,
      nama: user.nama,
      email: user.email,
      nohp: user.nohp,
      role: user.role,
    },
    getJwtSecret(),
    { expiresIn: '7d' }
  );
}

export function verifyToken(req, res, next) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ ok: false, message: 'Autentikasi diperlukan. Silakan masuk.' });
  }
  const token = authHeader.slice(7).trim();
  if (!token) {
    return res.status(401).json({ ok: false, message: 'Token autentikasi tidak ditemukan.' });
  }
  try {
    req.user = jwt.verify(token, getJwtSecret());
    return next();
  } catch {
    return res.status(401).json({ ok: false, message: 'Sesi berakhir atau token tidak valid. Silakan masuk kembali.' });
  }
}

export function optionalAuth(req, res, next) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    req.user = null;
    return next();
  }
  const token = authHeader.slice(7).trim();
  if (!token) {
    req.user = null;
    return next();
  }
  try {
    req.user = jwt.verify(token, getJwtSecret());
  } catch {
    req.user = null;
  }
  return next();
}

export function requireAdmin(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ ok: false, message: 'Autentikasi diperlukan.' });
  }
  if (req.user.role !== 'admin') {
    return res.status(403).json({ ok: false, message: 'Akses ditolak: khusus Petugas / Pos Keamanan.' });
  }
  return next();
}
