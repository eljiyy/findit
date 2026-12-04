// Centralized API Client with smart port auto-detection, safe non-JSON error handling, JWT auth & asset resolution

const TOKEN_KEY = 'fi_pro13_jwt_token';
const USER_KEY = 'fi_pro13_user';

export const BACKEND_CONNECTION_ERROR =
  "Tidak dapat terhubung ke server backend (Port 5000). Pastikan 'npm start' sudah berjalan di terminal backend.";

export const DEFAULT_FALLBACK_IMAGE = 'assets/images/bgpoltek.jpeg';
export const IMG_FALLBACK_ATTR =
  'onerror="this.onerror=null;this.src=\'assets/images/bgpoltek.jpeg\';"';

export function escapeHTML(value) {
  return String(value ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])
  );
}

if (typeof window !== 'undefined' && typeof window.escapeHTML !== 'function') {
  window.escapeHTML = escapeHTML;
}

function normalizeBaseUrl(raw) {
  return String(raw || '')
    .trim()
    .replace(/\/+$/, '')
    .replace(/\/api$/i, '');
}

/**
 * Centralized environment-aware API & asset origin resolver:
 * 1. Explicit runtime override via `window.FINDIT_API_URL` (or `window.FINDIT_API_BASE`)
 * 2. HTML meta tag `<meta name="findit-api-url" content="https://...">` (split Vercel + Render deploys)
 * 3. Smart local port auto-detection: when opened via XAMPP Apache (port 80), Live Server (port 5500),
 *    or file:// on localhost/127.0.0.1 with port !== '5000', automatically route to http://localhost:5000
 * 4. Same-origin (`window.location.origin`) when served directly by Express (port 5000) or production host
 */
export function getApiBase() {
  if (typeof window !== 'undefined') {
    const globalOverride = window.FINDIT_API_URL || window.FINDIT_API_BASE;
    if (globalOverride && String(globalOverride).trim()) {
      return normalizeBaseUrl(globalOverride);
    }
  }

  if (typeof document !== 'undefined' && typeof document.querySelector === 'function') {
    const metaEl = document.querySelector('meta[name="findit-api-url"]');
    const metaContent = metaEl?.getAttribute('content');
    if (metaContent && metaContent.trim()) {
      return normalizeBaseUrl(metaContent);
    }
  }

  if (typeof window !== 'undefined' && window.location) {
    const { protocol, hostname, port, origin } = window.location;
    const isLocalHost = hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '';
    if (protocol === 'file:' || (isLocalHost && String(port || '') !== '5000')) {
      return 'http://localhost:5000';
    }
    if (origin && origin !== 'null' && /^https?:\/\//i.test(origin)) {
      return normalizeBaseUrl(origin);
    }
  }

  return '';
}

export const API_BASE_URL = getApiBase();

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore storage errors
  }
}

export function getStoredUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setStoredUser(user) {
  try {
    if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
    else localStorage.removeItem(USER_KEY);
  } catch {
    // ignore storage errors
  }
}

export function clearSessionStorage() {
  setToken('');
  setStoredUser(null);
}

/**
 * Safely resolves image/upload URLs for local Express, XAMPP Apache subpath, and Vercel+Render cloud deployment.
 * Prefixes any /uploads/ path with API_BASE_URL so uploaded photos load properly on Vercel.
 */
export function resolveMediaUrl(rawPath, fallback = DEFAULT_FALLBACK_IMAGE) {
  const path = String(rawPath || '').trim();
  if (!path) return fallback;
  if (/^(data:|blob:|https?:\/\/)/i.test(path)) return path;

  const apiBase = getApiBase();
  if (path.startsWith('/uploads/') || path.startsWith('uploads/')) {
    const clean = path.startsWith('/') ? path : `/${path}`;
    try {
      return encodeURI(`${apiBase}${decodeURI(clean)}`);
    } catch {
      return encodeURI(`${apiBase}${clean}`);
    }
  }

  // Normalize "/images/..." or "images/..." or "assets/images/..." to relative "assets/images/..."
  let normalized = path;
  if (normalized.startsWith('/assets/images/')) {
    normalized = normalized.slice(1);
  } else if (normalized.startsWith('/images/')) {
    normalized = `assets/images/${normalized.slice('/images/'.length)}`;
  } else if (normalized.startsWith('images/')) {
    normalized = `assets/images/${normalized.slice('images/'.length)}`;
  }

  // Normalize legacy spaced image names to actual hyphenated files on disk
  normalized = normalized
    .replace(/dompet(?:%20|\s)+kulit\.png$/i, 'dompet-kulit.png')
    .replace(/kunci(?:%20|\s)+motor\.png$/i, 'kunci-motor.png');

  // Decode first to avoid double-encoding %20 if already encoded
  try {
    return encodeURI(decodeURI(normalized));
  } catch {
    return encodeURI(normalized);
  }
}

let inflightRequests = 0;
const loadingListeners = new Set();
const unauthorizedListeners = new Set();

export function onApiLoadingChange(fn) {
  loadingListeners.add(fn);
  return () => loadingListeners.delete(fn);
}

export function onUnauthorized(fn) {
  unauthorizedListeners.add(fn);
  return () => unauthorizedListeners.delete(fn);
}

function notifyUnauthorized(message) {
  unauthorizedListeners.forEach((fn) => {
    try {
      fn(message);
    } catch {
      // ignore listener errors
    }
  });
}

function setInflight(delta) {
  inflightRequests = Math.max(0, inflightRequests + delta);
  const active = inflightRequests > 0;
  loadingListeners.forEach((fn) => fn(active));
}

async function request(endpoint, options = {}) {
  const apiBase = getApiBase();
  const token = getToken();
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;

  const headers = new Headers(options.headers || {});
  if (!isFormData && options.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const track = options.trackLoading !== false;
  if (track) setInflight(1);

  try {
    const res = await fetch(`${apiBase}${endpoint}`, {
      method: options.method || 'GET',
      headers,
      body: isFormData || options.body === undefined || typeof options.body === 'string'
        ? options.body
        : JSON.stringify(options.body),
    });

    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    let data;
    if (contentType.includes('application/json')) {
      try {
        data = await res.json();
      } catch {
        data = { ok: false, message: BACKEND_CONNECTION_ERROR };
      }
    } else {
      // Never dump raw HTML (e.g. Apache 404 <!DOCTYPE HTML> or proxy error pages) into UI alerts
      const rawText = await res.text().catch(() => '');
      const looksLikeHtml = /<!doctype|<html|<head|<body|<title/i.test(rawText);
      const safeMessage =
        !res.ok || looksLikeHtml
          ? BACKEND_CONNECTION_ERROR
          : rawText.trim().slice(0, 200) || 'Berhasil.';
      data = { ok: res.ok && !looksLikeHtml, message: safeMessage };
    }

    if (!res.ok) {
      const rawErr = typeof data?.message === 'string' ? data.message : '';
      const errMessage =
        !rawErr || /<!doctype|<html/i.test(rawErr)
          ? BACKEND_CONNECTION_ERROR
          : rawErr;
      if (res.status === 401 && !options.ignoreUnauthorized) {
        clearSessionStorage();
        if (!options.silentUnauthorized) {
          if (unauthorizedListeners.size > 0) {
            notifyUnauthorized(errMessage || 'Sesi Anda telah berakhir. Silakan masuk kembali.');
          } else if (
            typeof window !== 'undefined' &&
            window.location &&
            !/login\.html$/i.test(window.location.pathname || '')
          ) {
            window.location.replace('login.html?reason=session_expired');
          }
        }
      }
      return {
        ok: false,
        status: res.status,
        message: errMessage,
        data: data?.data,
      };
    }

    return {
      ok: data?.ok !== false,
      status: res.status,
      message: data?.message || 'Berhasil.',
      data: data?.data !== undefined ? data.data : data,
      meta: data?.meta,
    };
  } catch {
    return {
      ok: false,
      status: 0,
      message: BACKEND_CONNECTION_ERROR,
    };
  } finally {
    if (track) setInflight(-1);
  }
}

export const api = {
  auth: {
    login: (payload) => request('/api/auth/login', { method: 'POST', body: payload, ignoreUnauthorized: true }),
    register: (payload) => request('/api/auth/register', { method: 'POST', body: payload, ignoreUnauthorized: true }),
    me: (opts = {}) => request('/api/auth/me', { method: 'GET', trackLoading: false, ...opts }),
    updateProfile: (formData) => request('/api/auth/profile', { method: 'PUT', body: formData }),
    updatePassword: (payload) => request('/api/auth/password', { method: 'PUT', body: payload }),
  },
  items: {
    list: (params = {}) => {
      const qs = new URLSearchParams();
      if (params.statusTab) qs.set('statusTab', params.statusTab);
      if (params.status) qs.set('status', params.status);
      if (params.location) qs.set('location', params.location);
      if (params.categories?.length) qs.set('categories', params.categories.join(','));
      if (params.q) qs.set('q', params.q);
      const suffix = qs.toString() ? `?${qs.toString()}` : '';
      return request(`/api/items${suffix}`, { method: 'GET', trackLoading: params.trackLoading !== false });
    },
    stats: () => request('/api/items/stats', { method: 'GET', trackLoading: false }),
    create: (formData) => request('/api/items', { method: 'POST', body: formData }),
    update: (id, formData) => request(`/api/items/${id}`, { method: 'PUT', body: formData }),
    updateStatus: (id, status) => request(`/api/items/${id}/status`, { method: 'PATCH', body: { status } }),
    updateVerifikasi: (id, verifikasi, catatan_admin = '') =>
      request(`/api/items/${id}/verifikasi`, { method: 'PATCH', body: { verifikasi, catatan_admin } }),
    remove: (id) => request(`/api/items/${id}`, { method: 'DELETE' }),
  },
  claims: {
    list: () => request('/api/claims', { method: 'GET', trackLoading: false }),
    create: (formData) => request('/api/claims', { method: 'POST', body: formData }),
    updateChecklist: (id, cek) => request(`/api/claims/${id}`, { method: 'PATCH', body: { cek } }),
    decide: (id, decision, reason = '') =>
      request(`/api/claims/${id}/decision`, { method: 'POST', body: { decision, reason } }),
  },
  master: {
    listKategori: () => request('/api/kategori', { method: 'GET', trackLoading: false }),
    createKategori: (payload) => request('/api/kategori', { method: 'POST', body: payload }),
    updateKategori: (id, payload) => request(`/api/kategori/${id}`, { method: 'PUT', body: payload }),
    deleteKategori: (id) => request(`/api/kategori/${id}`, { method: 'DELETE' }),
    listPelapor: () => request('/api/pelapor', { method: 'GET', trackLoading: false }),
    createPelapor: (payload) => request('/api/pelapor', { method: 'POST', body: payload }),
    updatePelapor: (id, payload) => request(`/api/pelapor/${id}`, { method: 'PUT', body: payload }),
    deletePelapor: (id) => request(`/api/pelapor/${id}`, { method: 'DELETE' }),
    getRekap: (fromDate = '', toDate = '') => {
      const qs = new URLSearchParams();
      if (fromDate) qs.set('fromDate', fromDate);
      if (toDate) qs.set('toDate', toDate);
      const suffix = qs.toString() ? `?${qs.toString()}` : '';
      return request(`/api/rekap${suffix}`, { method: 'GET', trackLoading: false });
    },
    resetSeed: () => request('/api/admin/reset-demo', { method: 'POST' }),
  },
  admin: {
    resetDemo: () => request('/api/admin/reset-demo', { method: 'POST' }),
  },
};
