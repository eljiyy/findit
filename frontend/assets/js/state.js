// Shared constants, domain helpers, reactive state store, and hash router

export const ADMIN_WA_NUMBER = '6281572877012';
export const BUILDINGS = ['Gedung Utama', 'Techno', 'TA', 'RTF', 'Area Lainnya'];
export const STATUS_OPTIONS = ['Aktif', 'Cocok/Ditemukan', 'Dikembalikan', 'Ditutup'];
export const VERIF_OPTIONS = ['Menunggu', 'Valid', 'Tidak Valid'];

export function todayISO(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function parseTimestampSafe(value) {
  if (!value) return NaN;
  if (value instanceof Date) return value.getTime();
  const raw = String(value).trim();
  if (!raw || raw.startsWith('0000-00-00')) return NaN;
  const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(raw)
    ? raw.replace(' ', 'T')
    : raw;
  return Date.parse(normalized);
}

export function formatTanggalID(iso) {
  if (!iso) return '-';
  const raw = String(iso).trim();
  const match = raw.match(/^(\d{4}-\d{2}-\d{2})/);
  const clean = match ? match[1] : raw.slice(0, 10);
  const d = new Date(`${clean}T00:00:00`);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTimeShortID(isoTimestamp, fallbackDate = '') {
  const ts = parseTimestampSafe(isoTimestamp);
  if (!Number.isNaN(ts)) {
    const d = new Date(ts);
    const datePart = d.toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
    const timePart = d.toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    return `${datePart}, ${timePart}`;
  }
  return fallbackDate ? formatTanggalID(fallbackDate) : '-';
}

export function formatKodeLaporan(id) {
  return `FND-${String(id).padStart(3, '0')}`;
}

export function formatKodeKlaim(id) {
  return `CLM-${String(id).padStart(3, '0')}`;
}

export function formatRelativeTimeID(isoTimestamp, fallbackDate) {
  const ts = parseTimestampSafe(isoTimestamp);
  if (!Number.isNaN(ts)) {
    const diffMs = Math.max(0, Date.now() - ts);
    const diffMins = Math.floor(diffMs / 60000);
    if (diffMins < 5) return 'Baru saja';
    if (diffMins < 60) return `${diffMins} menit lalu`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours} jam lalu`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays <= 7) return `${diffDays} hari lalu`;
  }
  return fallbackDate ? formatTanggalID(fallbackDate) : '-';
}

export function isValidIndoPhone(value) {
  const clean = String(value || '').replace(/[\s-]/g, '');
  if (!clean) return false;
  const digits = clean.startsWith('+62')
    ? `62${clean.slice(3)}`
    : clean.startsWith('62')
      ? clean
      : clean.startsWith('0')
        ? clean
        : '';
  return /^(08|628)[0-9]{8,12}$/.test(digits) && digits.length >= 10 && digits.length <= 14;
}

export function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || '').trim());
}

export function isValidKontak(value) {
  const v = (value || '').trim();
  if (!v) return false;
  return isValidIndoPhone(v) || isValidEmail(v);
}

export const isSelesai = (r) => r.status === 'Dikembalikan' || r.status === 'Ditutup';

export function matchTab(r, tab) {
  if (tab === 'hilang') return r.tipe === 'Hilang' && !isSelesai(r);
  if (tab === 'ditemukan') return r.tipe === 'Ditemukan' && !isSelesai(r);
  if (tab === 'selesai') return isSelesai(r);
  return true;
}

export function matchLocation(r, key) {
  if (key === 'utama') return r.gedung === 'Gedung Utama';
  if (key === 'tekno') return r.gedung === 'Techno';
  if (key === 'ta') return r.gedung === 'TA';
  if (key === 'parkir') return /parkir/i.test(r.lokasi);
  if (key === 'kantin') return /kantin/i.test(r.lokasi);
  return true;
}

export function groupOfClay(k) {
  if (k === 'electronics') return 'elektronik';
  if (k === 'keys') return 'kunci';
  if (k === 'idcard') return 'ktm';
  return 'pribadi';
}

export function matchCategoryGroups(r, groups) {
  return !groups || groups.length === 0 || groups.includes(groupOfClay(r.kategori_clay));
}

export function filterReportsClient(
  allReports,
  { statusTab, statusFilter = '', locationKey, categoryGroups, searchQuery }
) {
  const q = (searchQuery || '').trim().toLowerCase();
  return allReports.filter((r) => {
    if (!matchTab(r, statusTab)) return false;
    if (statusFilter && r.status !== statusFilter) return false;
    if (!matchLocation(r, locationKey)) return false;
    if (!matchCategoryGroups(r, categoryGroups)) return false;
    if (q) {
      const haystack = [r.kode_laporan, r.nama_barang, r.kategori_nama, r.gedung, r.lokasi, r.ciri]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

export function computeTabCounts(allReports) {
  return {
    semua: allReports.length,
    hilang: allReports.filter((r) => matchTab(r, 'hilang')).length,
    ditemukan: allReports.filter((r) => matchTab(r, 'ditemukan')).length,
    selesai: allReports.filter((r) => matchTab(r, 'selesai')).length,
  };
}

export function computeRekapLocal(reports, kategoriList, fromDate = '', toDate = '') {
  const rows = reports.filter(
    (l) => (!fromDate || l.tanggal >= fromDate) && (!toDate || l.tanggal <= toDate)
  );
  const total = rows.length;
  const aktif = rows.filter((r) => r.status === 'Aktif').length;
  const cocok = rows.filter((r) => r.status === 'Cocok/Ditemukan').length;
  const dikembalikan = rows.filter((r) => r.status === 'Dikembalikan').length;
  const ditutup = rows.filter((r) => r.status === 'Ditutup').length;
  const hilang = rows.filter((r) => r.tipe === 'Hilang').length;
  const ditemukan = rows.filter((r) => r.tipe === 'Ditemukan').length;
  const menungguVerifikasi = rows.filter((r) => r.verifikasi === 'Menunggu').length;
  const resolved = dikembalikan + ditutup;
  const resolutionRate = total > 0 ? Math.round((resolved / total) * 100) : 0;

  const byKategori = (kategoriList || []).map((k) => ({
    id_kategori: k.id_kategori,
    nama_kategori: k.nama_kategori,
    count: rows.filter((r) => Number(r.id_kategori) === Number(k.id_kategori)).length,
  }));

  const byGedung = BUILDINGS.map((gedung) => ({
    gedung,
    count: rows.filter((r) => r.gedung === gedung).length,
  }));

  return {
    total,
    aktif,
    cocok,
    dikembalikan,
    ditutup,
    hilang,
    ditemukan,
    menungguVerifikasi,
    resolutionRate,
    byKategori,
    byGedung,
  };
}

export const PAGE_HASH = {
  discovery: '#/feed',
  daftar: '#/feed',
  lapor: '#/lapor',
  dashboard: '#/laporan-saya',
  settings: '#/pengaturan',
  admin: '#/admin',
  board: '#/komponen',
};

export function pageFromHash(hash) {
  const clean = String(hash || '').split('?')[0].toLowerCase();
  if (clean === '#/lapor') return 'lapor';
  if (clean === '#/laporan-saya') return 'dashboard';
  if (clean === '#/pengaturan') return 'settings';
  if (clean === '#/admin') return 'admin';
  if (clean === '#/komponen') return 'board';
  return 'discovery';
}

export const store = {
  state: {
    session: null,
    activePage: 'discovery',
    statusTab: 'semua',
    statusFilter: '',
    locationKey: '',
    categoryGroups: [],
    searchQuery: '',
    allReports: [],
    filteredReports: [],
    kategori: [],
    pelapor: [],
    claims: [],
    pendingClaimsCount: 0,
    isFiltering: true,
    apiLoading: false,
    inspectId: null,
    claimsExpanded: false,
    editingReport: null,
    composerTipe: 'Hilang',
    returnPage: 'discovery',
    adminView: 'verifikasi',
    selectedClaimId: null,
    successModal: {
      open: false,
      mode: 'report',
      trackingCode: '',
      itemName: '',
      subtitle: '',
      waUrl: '',
    },
    confirmState: {
      open: false,
      title: '',
      description: '',
      confirmLabel: 'Ya, Hapus',
      onConfirm: null,
    },
    toasts: [],
  },

  listeners: new Set(),

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  },

  emit(changed = {}) {
    this.listeners.forEach((fn) => fn(this.state, changed));
  },

  setState(patch, changed = {}) {
    Object.assign(this.state, patch);
    this.emit(changed);
  },

  syncHash(page) {
    const targetHash = PAGE_HASH[page] || '#/feed';
    if (window.location.hash !== targetHash) {
      window.history.replaceState(null, '', targetHash);
    }
  },

  notify(message, type = 'ok') {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    this.state.toasts = [...this.state.toasts, { id, message, type }];
    this.emit({ toastsOnly: true });
    window.setTimeout(() => {
      this.dismissToast(id);
    }, 3800);
  },

  dismissToast(id) {
    const before = this.state.toasts.length;
    this.state.toasts = this.state.toasts.filter((t) => t.id !== id);
    if (this.state.toasts.length !== before) {
      this.emit({ toastsOnly: true });
    }
  },
};
