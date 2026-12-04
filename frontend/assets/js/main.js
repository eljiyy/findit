// Application orchestrator (pure ES Modules, strict authentication-first architecture)

import {
  api,
  clearSessionStorage,
  getToken,
  onApiLoadingChange,
  onUnauthorized,
  setStoredUser,
  setToken,
} from './api.js';
import {
  filterReportsClient,
  formatKodeLaporan,
  pageFromHash,
  store,
} from './state.js';
import { applyBackgroundPref } from './themeBg.js';
import { renderTopProgressBar, updateTopProgressBar } from './ui.js';
import { bindAccountSettings, renderAccountSettings, resetSettingsDraft } from './views/accountSettings.js';
import { bindAdminWorkspace, renderAdminWorkspace } from './views/adminWorkspace.js';
import { bindClaimStatusBar, renderClaimStatusBar } from './views/claimStatusBar.js';
import { bindComponentBoard, renderComponentBoard } from './views/componentBoard.js';
import { bindDiscoveryFeed, patchDiscoveryFeed, renderDiscoveryFeed } from './views/discoveryFeed.js';
import { bindItemDetailDrawer, renderItemDetailDrawer, resetDrawerDraft } from './views/itemDetailDrawer.js';
import {
  bindConfirmDialog,
  bindSuccessModal,
  bindToasts,
  renderConfirmDialog,
  renderSuccessModal,
  renderToasts,
} from './views/modals.js';
import { bindNavbar, renderNavbar } from './views/navbar.js';
import { bindReportComposer, renderReportComposer, resetComposerDraft } from './views/reportComposer.js';
import { bindStudentDashboard, renderStudentDashboard } from './views/studentDashboard.js';

const appEl = document.getElementById('app');
appEl.innerHTML = `
  <div id="slot-progress">${renderTopProgressBar(false, true)}</div>
  <div id="slot-page"></div>
  <div id="slot-drawer"></div>
  <div id="slot-success-modal"></div>
  <div id="slot-confirm-modal"></div>
  <div id="slot-toasts"></div>
`;

const slotProgress = document.getElementById('slot-progress');
const slotPage = document.getElementById('slot-page');
const slotDrawer = document.getElementById('slot-drawer');
const slotSuccessModal = document.getElementById('slot-success-modal');
const slotConfirmModal = document.getElementById('slot-confirm-modal');
const slotToasts = document.getElementById('slot-toasts');

let lastRenderedLayout = null;
let filterTimer = null;
let filterRequestSeq = 0;

function redirectToLogin() {
  resetSettingsDraft();
  clearSessionStorage();
  window.location.replace('login.html');
}

function renderProgress() {
  const s = store.state;
  const active =
    s.apiLoading ||
    (s.isFiltering && (s.activePage === 'discovery' || s.activePage === 'daftar'));
  updateTopProgressBar(slotProgress.firstElementChild, active);
}

/* ==================== DATA SYNC HELPERS ==================== */
async function refreshAllData({ filterNow = false } = {}) {
  const s = store.state;
  const [itemsRes, katRes, statsRes] = await Promise.all([
    api.items.list({ trackLoading: false }),
    api.master.listKategori(),
    api.items.stats(),
  ]);

  if (itemsRes.ok && Array.isArray(itemsRes.data)) {
    s.allReports = itemsRes.data;
    s.filteredReports = filterReportsClient(s.allReports, s);
  }
  if (katRes.ok && Array.isArray(katRes.data)) {
    s.kategori = katRes.data;
  }
  if (statsRes.ok && statsRes.data) {
    s.pendingClaimsCount = Number(statsRes.data.diproses || 0);
  }

  if (s.session) {
    const promises = [api.claims.list()];
    if (s.session.role === 'admin') {
      promises.push(api.master.listPelapor());
    }
    const [claimsRes, pelRes] = await Promise.all(promises);
    if (claimsRes?.ok && Array.isArray(claimsRes.data)) {
      s.claims = claimsRes.data;
      s.pendingClaimsCount = s.claims.filter((c) => (c.status || 'Menunggu') === 'Menunggu').length;
    }
    if (pelRes?.ok && Array.isArray(pelRes.data)) {
      s.pelapor = pelRes.data;
    }
  } else {
    s.claims = [];
    s.pelapor = [];
  }

  if (filterNow) {
    await runServerFilter(220);
  } else {
    store.emit({ all: true });
  }
}

async function runServerFilter(minDelayMs = 340) {
  const s = store.state;
  const seq = ++filterRequestSeq;
  s.isFiltering = true;
  store.emit({ feedOnly: true });

  const startedAt = Date.now();
  const res = await api.items.list({
    statusTab: s.statusTab,
    status: s.statusFilter,
    location: s.locationKey,
    categories: s.categoryGroups,
    q: s.searchQuery.trim(),
    trackLoading: false,
  });

  const elapsed = Date.now() - startedAt;
  const remaining = Math.max(0, minDelayMs - elapsed);
  if (remaining > 0) {
    await new Promise((resolve) => window.setTimeout(resolve, remaining));
  }

  if (seq !== filterRequestSeq) return;

  if (res.ok && Array.isArray(res.data)) {
    s.filteredReports = res.data;
  } else {
    s.filteredReports = filterReportsClient(s.allReports, s);
  }
  s.isFiltering = false;
  store.emit({ feedOnly: true });
}

function scheduleFilter(delayMs = 320) {
  window.clearTimeout(filterTimer);
  const s = store.state;
  s.isFiltering = true;
  store.emit({ feedOnly: true });
  filterTimer = window.setTimeout(() => {
    runServerFilter(120);
  }, delayMs);
}

/* ==================== ACTION HANDLERS ==================== */
function handleNavigate(page) {
  const s = store.state;
  if (!s.session) {
    redirectToLogin();
    return;
  }
  if (page === 'dashboard' && s.session.role === 'admin') {
    s.activePage = 'admin';
    store.syncHash('admin');
    store.emit({ all: true });
    return;
  }
  if (page === 'admin' && s.session.role !== 'admin') {
    store.notify('Akses ditolak: Command Desk khusus Petugas Pos Keamanan.', 'err');
    s.activePage = 'discovery';
    store.syncHash('discovery');
    store.emit({ all: true });
    return;
  }
  s.activePage = page;
  store.syncHash(page);
  window.scrollTo({ top: 0 });
  store.emit({ all: true });
}

function openComposer(report = null) {
  const s = store.state;
  s.editingReport = report;
  s.composerTipe = report?.tipe ?? (s.statusTab === 'ditemukan' ? 'Ditemukan' : 'Hilang');
  if (s.activePage !== 'lapor') s.returnPage = s.activePage;
  resetComposerDraft();
  s.inspectId = null;
  s.activePage = 'lapor';
  store.syncHash('lapor');
  window.scrollTo({ top: 0 });
  store.emit({ all: true });
}

function leaveComposer() {
  const s = store.state;
  s.editingReport = null;
  resetComposerDraft();
  const next = s.returnPage === 'dashboard' && !s.session ? 'discovery' : s.returnPage;
  s.activePage = next || 'discovery';
  store.syncHash(s.activePage);
  store.emit({ all: true });
}

function handleStatusTab(tab) {
  const s = store.state;
  s.statusTab = tab;
  if (tab === 'semua' || tab === 'hilang' || tab === 'ditemukan') {
    if (s.statusFilter === 'Dikembalikan' || s.statusFilter === 'Ditutup') {
      s.statusFilter = '';
    }
  }
  if (s.activePage !== 'discovery' && s.activePage !== 'daftar') {
    s.activePage = 'discovery';
    store.syncHash('discovery');
  }
  scheduleFilter(160);
}

function handleMetricShortcut(metricKey) {
  const s = store.state;
  if (metricKey === 'hilang-aktif') {
    s.statusTab = 'hilang';
    s.statusFilter = 'Aktif';
  } else if (metricKey === 'temuan-aktif') {
    s.statusTab = 'ditemukan';
    s.statusFilter = 'Aktif';
  } else if (metricKey === 'kembali') {
    s.statusTab = 'semua';
    s.statusFilter = 'Dikembalikan';
  } else {
    s.statusTab = 'semua';
    s.statusFilter = '';
  }
  scheduleFilter(140);
}

function resetFilters() {
  const s = store.state;
  s.statusFilter = '';
  s.locationKey = '';
  s.categoryGroups = [];
  s.searchQuery = '';
  scheduleFilter(180);
}

function handleLogout() {
  redirectToLogin();
}

async function handleUpdateProfile(formData) {
  const res = await api.auth.updateProfile(formData);
  store.notify(res.message, res.ok ? 'ok' : 'err');
  if (res.ok && res.data?.user) {
    store.state.session = res.data.user;
    setStoredUser(res.data.user);
    if (res.data.token) setToken(res.data.token);
    await refreshAllData();
    return true;
  }
  return false;
}

async function handleUpdatePassword(payload) {
  const res = await api.auth.updatePassword(payload);
  if (res.ok) {
    store.notify(res.message, 'ok');
  } else {
    store.notify(res.message, 'err');
  }
  return res;
}

async function handleReportSubmit(input, editingId) {
  const fd = new FormData();
  fd.append('tipe', input.tipe);
  fd.append('id_kategori', String(input.id_kategori));
  fd.append('id_pelapor', String(input.id_pelapor));
  fd.append('nama_barang', input.nama_barang);
  fd.append('tanggal', input.tanggal);
  fd.append('gedung', input.gedung);
  fd.append('lokasi', input.lokasi);
  fd.append('ciri', input.ciri);
  fd.append('kontak', input.kontak);
  if (editingId && input.status) fd.append('status', input.status);
  if (input.fotoRemoved) fd.append('remove_foto', 'true');
  if (input.rawFile) fd.append('foto', input.rawFile);

  if (editingId) {
    const res = await api.items.update(editingId, fd);
    store.notify(res.message, res.ok ? 'ok' : 'err');
    if (res.ok) {
      await refreshAllData();
      leaveComposer();
      return true;
    }
    return false;
  }

  const res = await api.items.create(fd);
  store.notify(res.message, res.ok ? 'ok' : 'err');
  if (res.ok && res.data) {
    await refreshAllData();
    leaveComposer();
    store.state.successModal = {
      open: true,
      mode: 'report',
      trackingCode: res.data.kode_laporan || formatKodeLaporan(res.data.id_laporan),
      itemName: res.data.nama_barang,
      subtitle:
        'Laporan tersimpan dengan status Aktif dan masuk ke antrean verifikasi Petugas FindIt Polibatam.',
      waUrl: '',
    };
    store.emit({ modalsOnly: true });
    return true;
  }
  return false;
}

async function handleSubmitClaim(report, jawaban, rawFile) {
  if (!store.state.session) {
    redirectToLogin();
    return;
  }
  const fd = new FormData();
  fd.append('id_laporan', String(report.id_laporan));
  fd.append('jawaban', JSON.stringify(jawaban));
  if (rawFile) fd.append('lampiran', rawFile);

  const res = await api.claims.create(fd);
  if (!res.ok || !res.data) {
    store.notify(res.message, 'err');
    return;
  }
  resetDrawerDraft(report);
  await refreshAllData();
  store.notify(`Klaim ${res.data.kode} diajukan. Tahap berikutnya: Verifikasi Bukti.`, 'ok');
}

async function handleUpdateClaimChecklist(id, cek) {
  const res = await api.claims.updateChecklist(id, cek);
  if (!res.ok) {
    store.notify(res.message, 'err');
    store.emit({ pageOnly: true });
    return;
  }
  const persistedCek = res.data?.cek || cek;
  store.state.claims = store.state.claims.map((c) =>
    c.id_klaim === id ? { ...c, cek: persistedCek } : c
  );
  store.emit({ pageOnly: true });
}

async function handleAdminDecision(claim, decision, reason = '') {
  const res = await api.claims.decide(claim.id_klaim, decision, reason);
  if (!res.ok) {
    store.notify(res.message, 'err');
    return false;
  }
  const report = store.state.allReports.find((r) => r.id_laporan === claim.id_laporan);
  await refreshAllData();
  if (decision === 'reject') {
    store.notify(`Klaim ${claim.kode} ditolak.`, 'info');
  } else {
    store.notify(`Klaim ${claim.kode} disetujui. ${report ? `#${report.kode_laporan} ` : ''}diserahkan.`, 'ok');
  }
  return true;
}

async function handleDrawerClaimAction(report, action) {
  const claim = store.state.claims.find(
    (c) => c.id_laporan === report.id_laporan && (c.status || 'Menunggu') === 'Menunggu'
  );
  if (action === 'approve') {
    const res = await api.items.updateStatus(report.id_laporan, 'Cocok/Ditemukan');
    if (res.ok) {
      await refreshAllData();
      store.notify(`Bukti #${report.kode_laporan} disetujui. Lanjut ke serah terima.`, 'ok');
    } else {
      store.notify(res.message, 'err');
    }
    return;
  }
  if (!claim) return;
  await handleAdminDecision(claim, action === 'handover' ? 'approve' : 'reject');
}

async function handleUpdateStatus(id, status) {
  const res = await api.items.updateStatus(id, status);
  store.notify(res.message, res.ok ? 'ok' : 'err');
  if (res.ok) await refreshAllData();
}

async function handleUpdateVerifikasi(id, verif, catatan) {
  const res = await api.items.updateVerifikasi(id, verif, catatan);
  store.notify(res.message, res.ok ? 'ok' : 'err');
  if (res.ok) {
    await refreshAllData();
    return true;
  }
  return false;
}

function requestDeleteReport(report) {
  store.state.confirmState = {
    open: true,
    title: `Hapus Laporan #${report.kode_laporan}?`,
    description: `Yakin ingin menghapus laporan "${report.nama_barang}" ini? Tindakan ini tidak dapat dibatalkan.`,
    confirmLabel: 'Ya, Hapus',
    onConfirm: async () => {
      store.state.confirmState.open = false;
      store.emit({ modalsOnly: true });
      const res = await api.items.remove(report.id_laporan);
      store.notify(res.message, res.ok ? 'ok' : 'err');
      if (res.ok) {
        if (store.state.inspectId === report.id_laporan) store.state.inspectId = null;
        await refreshAllData();
      }
    },
  };
  store.emit({ modalsOnly: true });
}

async function handleAddKategori(nama, clay_key) {
  const res = await api.master.createKategori({ nama_kategori: nama, clay_key });
  store.notify(res.message, res.ok ? 'ok' : 'err');
  if (res.ok) {
    await refreshAllData();
    return true;
  }
  return false;
}

async function handleUpdateKategori(id, nama, clay_key) {
  const res = await api.master.updateKategori(id, { nama_kategori: nama, clay_key });
  store.notify(res.message, res.ok ? 'ok' : 'err');
  if (res.ok) {
    await refreshAllData();
    return true;
  }
  return false;
}

function requestDeleteKategori(k) {
  store.state.confirmState = {
    open: true,
    title: `Hapus Kategori "${k.nama_kategori}"?`,
    description:
      'Sistem akan menolak penghapusan secara otomatis jika kategori masih digunakan oleh transaksi pada tabel laporan_barang.',
    confirmLabel: 'Ya, Hapus',
    onConfirm: async () => {
      store.state.confirmState.open = false;
      store.emit({ modalsOnly: true });
      const res = await api.master.deleteKategori(k.id_kategori);
      store.notify(res.message, res.ok ? 'ok' : 'err');
      if (res.ok) await refreshAllData();
    },
  };
  store.emit({ modalsOnly: true });
}

async function handleAddPelapor(input) {
  const res = await api.master.createPelapor(input);
  store.notify(res.message, res.ok ? 'ok' : 'err');
  if (res.ok) {
    await refreshAllData();
    return true;
  }
  return false;
}

async function handleUpdatePelapor(id, input) {
  const res = await api.master.updatePelapor(id, input);
  store.notify(res.message, res.ok ? 'ok' : 'err');
  if (res.ok) {
    await refreshAllData();
    return true;
  }
  return false;
}

function requestDeletePelapor(p) {
  store.state.confirmState = {
    open: true,
    title: `Hapus Pelapor "${p.nama}"?`,
    description:
      'Sistem akan menolak penghapusan jika pelapor masih terhubung dengan laporan pada tabel laporan_barang.',
    confirmLabel: 'Ya, Hapus',
    onConfirm: async () => {
      store.state.confirmState.open = false;
      store.emit({ modalsOnly: true });
      const res = await api.master.deletePelapor(p.id_pelapor);
      store.notify(res.message, res.ok ? 'ok' : 'err');
      if (res.ok) await refreshAllData();
    },
  };
  store.emit({ modalsOnly: true });
}

function handleResetDemoData() {
  store.state.confirmState = {
    open: true,
    title: 'Reset Data Simulasi ke Awal?',
    description:
      'Seluruh tabel (akun, kategori, pelapor, laporan, dan klaim) akan di-reset bersih ke dataset awal findit_polibatam.sql untuk demo presentasi.',
    confirmLabel: 'Ya, Reset Demo',
    onConfirm: async () => {
      store.state.confirmState.open = false;
      store.emit({ modalsOnly: true });
      const res = await api.admin.resetDemo();
      store.notify(res.message, res.ok ? 'info' : 'err');
      if (res.ok) await refreshAllData();
    },
  };
  store.emit({ modalsOnly: true });
}

/* ==================== VIEW RENDERING ==================== */
function renderFooter(s) {
  const showStudentBar =
    s.session?.role === 'mahasiswa' &&
    s.claims.some((c) => c.nim === s.session.nim) &&
    (s.activePage === 'discovery' || s.activePage === 'daftar');

  return `
    <footer class="no-print site-footer ${showStudentBar ? 'site-footer--inset' : ''}">
      <div class="page-container site-footer__inner">
        <p>
          <strong class="font-display text-ink">FindIt Polibatam</strong> · Yusuf Fauzi | Fitra Luqmanul Safa · Politeknik Negeri Batam
        </p>
        <div class="flex flex-wrap items-center gap-4">
          <button type="button" data-footer-board class="footer-subtle-link">Component Board</button>
          <p class="meta-mono">
            Masuk sebagai <span class="text-ink">${s.session?.role === 'admin' ? 'Petugas Pos Keamanan' : `Mahasiswa (${s.session?.nim || '-'})`}</span>
          </p>
        </div>
      </div>
    </footer>
  `;
}

const discoveryHandlers = {
  onSearchChange: (q) => {
    store.state.searchQuery = q;
    scheduleFilter(320);
  },
  onLocationToggle: (key) => {
    store.state.locationKey = store.state.locationKey === key ? '' : key;
    scheduleFilter(240);
  },
  onCategoryToggle: (key) => {
    const groups = store.state.categoryGroups;
    store.state.categoryGroups = groups.includes(key)
      ? groups.filter((k) => k !== key)
      : [...groups, key];
    scheduleFilter(240);
  },
  onStatusFilterToggle: (status) => {
    store.state.statusFilter = !status || store.state.statusFilter === status ? '' : status;
    scheduleFilter(180);
  },
  onMetricShortcut: handleMetricShortcut,
  onResetFilters: resetFilters,
  onInspect: (id) => {
    const report = store.state.allReports.find((r) => r.id_laporan === id) || null;
    resetDrawerDraft(report);
    store.state.inspectId = id;
    store.emit({ drawerOnly: true });
  },
  onOpenReport: () => openComposer(null),
  onOpenBoard: () => {
    store.state.activePage = 'board';
    store.syncHash('board');
    window.scrollTo({ top: 0 });
    store.emit({ all: true });
  },
};

const adminHandlers = {
  onChangeView: (view) => {
    store.state.adminView = view;
    store.emit({ pageOnly: true });
  },
  onUpdateClaimChecklist: handleUpdateClaimChecklist,
  onDecision: handleAdminDecision,
  onInspectReport: (id) => {
    const report = store.state.allReports.find((r) => r.id_laporan === id) || null;
    resetDrawerDraft(report);
    store.state.inspectId = id;
    store.emit({ drawerOnly: true });
  },
  onOpenFeed: () => handleNavigate('discovery'),
  onOpenSettings: () => handleNavigate('settings'),
  onLogout: handleLogout,
  onNotify: (msg, type) => store.notify(msg, type),
  onOpenNewReport: () => openComposer(null),
  onEditReport: (r) => openComposer(r),
  onRequestDeleteReport: requestDeleteReport,
  onUpdateStatus: handleUpdateStatus,
  onUpdateVerifikasi: handleUpdateVerifikasi,
  onAddKategori: handleAddKategori,
  onUpdateKategori: handleUpdateKategori,
  onRequestDeleteKategori: requestDeleteKategori,
  onAddPelapor: handleAddPelapor,
  onUpdatePelapor: handleUpdatePelapor,
  onRequestDeletePelapor: requestDeletePelapor,
  onResetDemoData: handleResetDemoData,
};

function renderPageSlot(s, changed) {
  const isAdminPage = s.activePage === 'admin' && s.session?.role === 'admin';

  // Fast in-place patch for Admin tab / checklist updates (preserves Navbar & Footer without flash)
  if (changed.pageOnly && isAdminPage && lastRenderedLayout === 'admin') {
    const mainSlot = slotPage.querySelector('#slot-main');
    if (mainSlot) {
      mainSlot.innerHTML = renderAdminWorkspace(s);
      bindAdminWorkspace(mainSlot, s, adminHandlers);
      return;
    }
  }

  // Standard layout: Navbar + Content + Footer + ClaimStatusBar
  const isFeed = s.activePage === 'discovery' || s.activePage === 'daftar';
  if (changed.feedOnly && isFeed && lastRenderedLayout === 'discovery') {
    // Update navbar status tabs counts + active state and patch DiscoveryFeed in-place (keeps search focus!)
    const navSlot = slotPage.querySelector('#slot-navbar');
    if (navSlot) {
      navSlot.innerHTML = renderNavbar(s);
      bindNavbar(navSlot, {
        onNavigate: handleNavigate,
        onStatusTab: handleStatusTab,
        onOpenClaims: () => {
          s.claimsExpanded = true;
          store.emit({ claimsBarOnly: true });
        },
        onLogout: handleLogout,
        onOpenReport: () => openComposer(null),
      });
    }
    const mainSlot = slotPage.querySelector('#slot-main');
    if (mainSlot && patchDiscoveryFeed(mainSlot, s, discoveryHandlers)) {
      return;
    }
  }

  if (changed.claimsBarOnly && lastRenderedLayout === 'discovery') {
    const barSlot = slotPage.querySelector('#slot-claim-bar');
    if (barSlot) {
      barSlot.innerHTML = renderClaimStatusBar(s);
      bindClaimStatusBar(barSlot, s, {
        onToggle: () => {
          s.claimsExpanded = !s.claimsExpanded;
          store.emit({ claimsBarOnly: true });
        },
        onOpenReport: discoveryHandlers.onInspect,
        onNotify: (msg, type) => store.notify(msg, type),
      });
      return;
    }
  }

  let mainHtml = '';
  if (isAdminPage) {
    lastRenderedLayout = 'admin';
    mainHtml = renderAdminWorkspace(s);
  } else if (s.activePage === 'lapor') {
    lastRenderedLayout = 'lapor';
    mainHtml = renderReportComposer(s);
  } else if (s.activePage === 'board') {
    lastRenderedLayout = 'board';
    mainHtml = renderComponentBoard(s);
  } else if (s.activePage === 'dashboard' && s.session) {
    lastRenderedLayout = 'dashboard';
    mainHtml = renderStudentDashboard(s);
  } else if (s.activePage === 'settings' && s.session) {
    lastRenderedLayout = 'settings';
    mainHtml = renderAccountSettings(s);
  } else {
    lastRenderedLayout = 'discovery';
    mainHtml = renderDiscoveryFeed(s);
  }

  slotPage.innerHTML = `
    <div id="slot-navbar">${renderNavbar(s)}</div>
    <div id="slot-main">${mainHtml}</div>
    <div id="slot-footer">${renderFooter(s)}</div>
    <div id="slot-claim-bar">${renderClaimStatusBar(s)}</div>
  `;

  bindNavbar(slotPage.querySelector('#slot-navbar'), {
    onNavigate: handleNavigate,
    onStatusTab: handleStatusTab,
    onOpenClaims: () => {
      if (s.activePage !== 'discovery' && s.activePage !== 'daftar') {
        s.activePage = 'discovery';
        store.syncHash('discovery');
        s.claimsExpanded = true;
        store.emit({ all: true });
      } else {
        s.claimsExpanded = !s.claimsExpanded || true;
        store.emit({ claimsBarOnly: true });
      }
    },
    onLogout: handleLogout,
    onOpenReport: () => {
      if (s.activePage !== 'lapor' || s.editingReport) openComposer(null);
    },
  });

  const mainEl = slotPage.querySelector('#slot-main');
  if (isAdminPage) {
    bindAdminWorkspace(mainEl, s, adminHandlers);
  } else if (s.activePage === 'lapor') {
    bindReportComposer(mainEl, s, {
      onTipeChange: (t) => (s.composerTipe = t),
      onCancel: leaveComposer,
      onSubmit: handleReportSubmit,
      onRequireLogin: redirectToLogin,
    });
  } else if (s.activePage === 'board') {
    bindComponentBoard(mainEl, s, {
      onBack: () => handleNavigate('discovery'),
      onInspect: discoveryHandlers.onInspect,
    });
  } else if (s.activePage === 'dashboard' && s.session) {
    bindStudentDashboard(mainEl, s, {
      onBackToFeed: () => handleNavigate('discovery'),
      onOpenNewReport: () => openComposer(null),
      onInspectReport: discoveryHandlers.onInspect,
      onEditReport: (r) => openComposer(r),
      onRequestDeleteReport: requestDeleteReport,
      onNotify: (msg, type) => store.notify(msg, type),
    });
  } else if (s.activePage === 'settings' && s.session) {
    bindAccountSettings(mainEl, s, {
      onBack: () => handleNavigate(s.session?.role === 'admin' ? 'admin' : 'discovery'),
      onUpdateProfile: handleUpdateProfile,
      onUpdatePassword: handleUpdatePassword,
      onNotify: (msg, type) => store.notify(msg, type),
    });
  } else {
    bindDiscoveryFeed(mainEl, s, discoveryHandlers);
  }

  const footerBoardBtn = slotPage.querySelector('[data-footer-board]');
  if (footerBoardBtn) {
    footerBoardBtn.addEventListener('click', () => discoveryHandlers.onOpenBoard());
  }

  const barSlot = slotPage.querySelector('#slot-claim-bar');
  if (barSlot) {
    bindClaimStatusBar(barSlot, s, {
      onToggle: () => {
        s.claimsExpanded = !s.claimsExpanded;
        store.emit({ claimsBarOnly: true });
      },
      onOpenReport: discoveryHandlers.onInspect,
      onNotify: (msg, type) => store.notify(msg, type),
    });
  }
}

function renderDrawerSlot(s) {
  slotDrawer.innerHTML = renderItemDetailDrawer(s);
  bindItemDetailDrawer(slotDrawer, s, {
    onClose: () => {
      s.inspectId = null;
      store.emit({ drawerOnly: true });
    },
    onEdit: (r) => openComposer(r),
    onRequestDelete: requestDeleteReport,
    onUpdateVerifikasi: handleUpdateVerifikasi,
    onSubmitClaim: handleSubmitClaim,
    onClaimAction: handleDrawerClaimAction,
    onRequireLogin: redirectToLogin,
    onNotify: (msg, type) => store.notify(msg, type),
  });
}

function renderModalsSlot(s) {
  slotSuccessModal.innerHTML = renderSuccessModal(s.successModal);
  bindSuccessModal(slotSuccessModal, s.successModal, {
    onClose: () => {
      s.successModal = { ...s.successModal, open: false };
      store.emit({ modalsOnly: true });
    },
  });

  slotConfirmModal.innerHTML = renderConfirmDialog(s.confirmState);
  bindConfirmDialog(slotConfirmModal, s.confirmState, {
    onConfirm: () => s.confirmState.onConfirm?.(),
    onCancel: () => {
      s.confirmState.open = false;
      store.emit({ modalsOnly: true });
    },
  });
}

function renderToastsSlot(s) {
  slotToasts.innerHTML = renderToasts(s.toasts);
  bindToasts(slotToasts, (id) => store.dismissToast(id));
}

store.subscribe((s, changed) => {
  renderProgress();
  if (changed.toastsOnly) {
    renderToastsSlot(s);
    return;
  }
  if (changed.modalsOnly) {
    renderModalsSlot(s);
    return;
  }
  if (changed.drawerOnly) {
    renderDrawerSlot(s);
    return;
  }
  if (changed.claimsBarOnly || changed.feedOnly || changed.pageOnly || changed.all) {
    renderPageSlot(s, changed);
    if (changed.all) {
      renderDrawerSlot(s);
      renderModalsSlot(s);
      renderToastsSlot(s);
    }
  }
});

onApiLoadingChange((active) => {
  store.state.apiLoading = active;
  renderProgress();
});

onUnauthorized(() => {
  redirectToLogin();
});

window.addEventListener('hashchange', () => {
  const target = pageFromHash(window.location.hash);
  if (target !== store.state.activePage) {
    handleNavigate(target);
  }
});

/* ==================== BOOTSTRAP (STRICT AUTH VERIFICATION) ==================== */
async function bootstrap() {
  applyBackgroundPref();

  const token = getToken();
  if (!token) {
    redirectToLogin();
    return;
  }

  const meRes = await api.auth.me({ silentUnauthorized: true });
  if (!meRes.ok || meRes.status === 401 || meRes.status === 403 || !meRes.data?.user) {
    redirectToLogin();
    return;
  }

  const user = meRes.data.user;
  store.state.session = user;
  setStoredUser(user);

  const initialPage = pageFromHash(window.location.hash);
  if (initialPage === 'admin') {
    store.state.activePage = user.role === 'admin' ? 'admin' : 'discovery';
  } else if (initialPage === 'dashboard') {
    store.state.activePage = user.role === 'admin' ? 'admin' : 'dashboard';
  } else if (!window.location.hash && user.role === 'admin') {
    store.state.activePage = 'admin';
  } else {
    store.state.activePage = initialPage;
  }
  store.syncHash(store.state.activePage);

  // Reveal UI only after server-side session check succeeds (zero unauthenticated flash)
  document.documentElement.classList.remove('auth-verifying');

  store.state.isFiltering = true;
  store.emit({ all: true });

  await refreshAllData();

  window.setTimeout(() => {
    store.state.isFiltering = false;
    store.emit({ feedOnly: true });
  }, 320);
}

bootstrap();
