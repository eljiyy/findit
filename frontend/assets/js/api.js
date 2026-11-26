// Centralized API Client with JWT Bearer token handling, loading tracking & asset URL resolution

const TOKEN_KEY = 'fi_pro13_jwt_token';

/**
 * Resolve API origin automatically:
 * - Same-origin when served via Express (e.g., http://localhost:5000)
 * - Explicit http://localhost:5000 when opened via XAMPP Apache (port 80/443) or file://
 */
export function getApiBase() {
  if (typeof window !== 'undefined' && window.FINDIT_API_BASE) {
    return String(window.FINDIT_API_BASE).replace(/\/$/, '');
  }
  const { protocol, hostname, port, pathname } = window.location;
  if (protocol === 'file:') return 'http://localhost:5000';
  if (pathname.includes('/findit/frontend') || (port !== '5000' && (hostname === 'localhost' || hostname === '127.0.0.1'))) {
    return `${protocol}//${hostname}:5000`;
  }
  return '';
}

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

/**
 * Safely resolves image/upload URLs for both Express static hosting and XAMPP Apache subpath.
 * Handles filenames with special characters via encodeURI.
 */
export function resolveMediaUrl(rawPath, fallback = 'assets/images/bgpoltek.jpeg') {
  const path = String(rawPath || '').trim();
  if (!path) return fallback;
  if (/^(data:|blob:|https?:\/\/)/i.test(path)) return path;

  const apiBase = getApiBase();
  if (path.startsWith('/uploads/') || path.startsWith('uploads/')) {
    const clean = path.startsWith('/') ? path : `/${path}`;
    return encodeURI(`${apiBase}${clean}`);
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

  // Decode first to avoid double-encoding %20 if already encoded
  try {
    return encodeURI(decodeURI(normalized));
  } catch {
    return encodeURI(normalized);
  }
}

let inflightRequests = 0;
const loadingListeners = new Set();

export function onApiLoadingChange(fn) {
  loadingListeners.add(fn);
  return () => loadingListeners.delete(fn);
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

    const contentType = res.headers.get('content-type') || '';
    const data = contentType.includes('application/json')
      ? await res.json()
      : { ok: res.ok, message: await res.text() };

    if (!res.ok) {
      if (res.status === 401 && !options.ignoreUnauthorized) {
        setToken('');
      }
      return {
        ok: false,
        status: res.status,
        message: data?.message || `Permintaan gagal (HTTP ${res.status}).`,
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
  } catch (err) {
    return {
      ok: false,
      status: 0,
      message: 'Tidak dapat terhubung ke server backend (pastikan server Express berjalan di port 5000).',
    };
  } finally {
    if (track) setInflight(-1);
  }
}

export const api = {
  auth: {
    login: (payload) => request('/api/auth/login', { method: 'POST', body: payload, ignoreUnauthorized: true }),
    register: (payload) => request('/api/auth/register', { method: 'POST', body: payload, ignoreUnauthorized: true }),
    me: () => request('/api/auth/me', { method: 'GET', trackLoading: false }),
  },
  items: {
    list: (params = {}) => {
      const qs = new URLSearchParams();
      if (params.statusTab) qs.set('statusTab', params.statusTab);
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
    resetSeed: () => request('/api/rekap/reset-seed', { method: 'POST' }),
  },
};
