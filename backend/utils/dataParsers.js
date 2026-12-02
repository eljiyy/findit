/**
 * Safe parsing utilities for MySQL JSON, DATE, and DATETIME columns.
 * Prevents JSON.parse crashes and Invalid Date / RangeError exceptions.
 */

export function parseJsonSafe(val, fallback) {
  if (val === null || val === undefined || val === '') return fallback;
  if (typeof val === 'object') return val;
  try {
    const parsed = JSON.parse(String(val));
    return parsed === null || parsed === undefined ? fallback : parsed;
  } catch {
    return fallback;
  }
}

export function parseJsonArraySafe(val, fallback = []) {
  const parsed = parseJsonSafe(val, fallback);
  return Array.isArray(parsed) ? parsed : fallback;
}

/**
 * Safely converts MySQL DATETIME strings ("YYYY-MM-DD HH:mm:ss"), ISO strings,
 * or Date instances into a valid ISO-8601 string.
 */
export function toSafeISOString(val, fallback = undefined) {
  if (val === null || val === undefined || val === '') return fallback;
  if (val instanceof Date) {
    return Number.isNaN(val.getTime()) ? fallback : val.toISOString();
  }
  const raw = String(val).trim();
  if (!raw || raw.startsWith('0000-00-00')) return fallback;

  // Normalize MySQL "YYYY-MM-DD HH:mm:ss" -> "YYYY-MM-DDTHH:mm:ss"
  const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(raw)
    ? raw.replace(' ', 'T')
    : raw;

  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return fallback;
  return d.toISOString();
}

/**
 * Safely extracts YYYY-MM-DD from MySQL DATE strings or Date instances.
 */
export function toSafeDateString(val, fallback = '') {
  if (val === null || val === undefined || val === '') return fallback;
  if (val instanceof Date) {
    if (Number.isNaN(val.getTime())) return fallback;
    const y = val.getFullYear();
    const m = String(val.getMonth() + 1).padStart(2, '0');
    const day = String(val.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }
  const raw = String(val).trim();
  const match = raw.match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : fallback;
}
