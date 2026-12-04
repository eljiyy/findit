// Shared Backend Input Validation, Stored-XSS Sanitization & PII Masking Utilities

export const PRO13_TIPES = new Set(['Hilang', 'Ditemukan']);
export const PRO13_STATUSES = new Set(['Aktif', 'Cocok/Ditemukan', 'Dikembalikan', 'Ditutup']);
export const PRO13_VERIF = new Set(['Menunggu', 'Valid', 'Tidak Valid']);
export const CAMPUS_BUILDINGS = new Set(['Gedung Utama', 'Techno', 'TA', 'RTF', 'Area Lainnya']);
export const CAMPUS_SECURITY_WA = '628117700113';

/**
 * Strictly parses positive integer route/payload IDs (rejects floats, scientific notation, negatives, or non-digits).
 * Returns the integer value or null when invalid.
 */
export function parsePositiveInt(value) {
  const raw = String(value ?? '').trim();
  if (!/^[1-9]\d{0,10}$/.test(raw)) return null;
  const num = Number(raw);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
}

/**
 * Returns local calendar date in YYYY-MM-DD format.
 */
export function todayISO() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Strips <script>/<style> blocks, HTML tags, and control characters to prevent Stored XSS.
 */
export function sanitizeText(value, maxLen = 500) {
  const stripped = String(value ?? '')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]+>/g, '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim();
  return maxLen > 0 && stripped.length > maxLen ? stripped.slice(0, maxLen) : stripped;
}

/**
 * Validates Indonesian mobile numbers: 08... or 628... (accepting optional +62 prefix), 10–14 digits total.
 */
export function isValidIndoPhone(value) {
  const clean = String(value || '').replace(/[\s-]/g, '');
  if (!clean) return false;
  const normalized = clean.startsWith('+62') ? `62${clean.slice(3)}` : clean;
  return /^(08|628)[0-9]{8,12}$/.test(normalized) && normalized.length >= 10 && normalized.length <= 14;
}

export function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || '').trim());
}

export function isValidKontak(value) {
  const clean = sanitizeText(value, 150);
  if (!clean) return false;
  return isValidIndoPhone(clean) || isValidEmail(clean);
}

/**
 * Validates strict YYYY-MM-DD format, real calendar date, and rejects future dates.
 */
export function isValidDateNotFuture(value) {
  const raw = String(value || '').trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    return { ok: false, message: 'Tanggal kejadian wajib berformat YYYY-MM-DD.' };
  }
  const [y, m, d] = raw.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    Number.isNaN(dt.getTime()) ||
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() + 1 !== m ||
    dt.getUTCDate() !== d
  ) {
    return { ok: false, message: 'Tanggal kejadian tidak valid.' };
  }
  if (raw > todayISO()) {
    return { ok: false, message: 'Tanggal kejadian tidak boleh di masa depan.' };
  }
  return { ok: true, date: raw };
}

/**
 * Masks Indonesian phone numbers server-side: 081234567890 -> 0812••••7890.
 */
export function maskPhone(phone) {
  const raw = String(phone || '').trim();
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 7) return '••••••';
  const head = digits.slice(0, 4);
  const tail = digits.slice(-4);
  return `${head}••••${tail}`;
}

/**
 * Masks email addresses server-side: yusuf.fauzi@students.polibatam.ac.id -> yu•••@students.polibatam.ac.id.
 */
export function maskEmail(email) {
  const raw = String(email || '').trim();
  const at = raw.indexOf('@');
  if (at <= 0) return '•••@polibatam.ac.id';
  const local = raw.slice(0, at);
  const domain = raw.slice(at);
  const prefix = local.slice(0, Math.min(2, local.length));
  return `${prefix}•••${domain}`;
}

/**
 * Masks either phone number or email contact cleanly.
 */
export function maskContact(contact) {
  const raw = String(contact || '').trim();
  if (!raw) return 'Terlindungi · Hubungi Pos Keamanan';
  if (raw.includes('@')) return maskEmail(raw);
  if (/\d{7,}/.test(raw.replace(/\D/g, ''))) return maskPhone(raw);
  return 'Terlindungi · Hubungi Pos Keamanan';
}
