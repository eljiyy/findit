// Unified Student Activity Hub (2 Clean Tabs: Laporan Saya | Klaim Saya) + Shared CSV Export Helper

import { icons } from '../icons.js';
import { escHtml, printClaimProof } from '../printDocs.js';
import {
  STATUS_OPTIONS,
  formatDateTimeShortID,
  formatRelativeTimeID,
  formatTanggalID,
  todayISO,
} from '../state.js';
import {
  renderCaseStatusBadge,
  renderEmptyMagnifierSvg,
  renderStatusTracker,
  renderVerifBadge,
} from '../ui.js';
import { claimProgress } from './claimStatusBar.js';

const STUDENT_FILTER_PILLS = [
  { key: 'semua', label: 'Semua' },
  { key: 'Aktif', label: 'Aktif' },
  { key: 'Cocok/Ditemukan', label: 'Cocok/Ditemukan' },
  { key: 'Dikembalikan', label: 'Dikembalikan' },
  { key: 'Ditutup', label: 'Ditutup' },
];

const studentDashState = {
  tab: 'laporan', // 'laporan' | 'klaim'
  filter: 'semua',
};

export function setStudentDashboardTab(tab) {
  studentDashState.tab = tab === 'klaim' ? 'klaim' : 'laporan';
}

function matchesStudentFilter(r, filterKey) {
  if (STATUS_OPTIONS.includes(filterKey)) return r.status === filterKey;
  return true;
}

function renderClaimStatusBadge(claimStatus) {
  if (claimStatus === 'Disetujui') {
    return `<span class="badge-status badge-green">Valid</span>`;
  }
  if (claimStatus === 'Ditolak') {
    return `<span class="badge-status badge-rose">Tidak Valid</span>`;
  }
  return `<span class="badge-status badge-amber">Menunggu</span>`;
}

function renderStudentReportsTab(myReports) {
  const filterCounts = {
    semua: myReports.length,
    Aktif: myReports.filter((r) => matchesStudentFilter(r, 'Aktif')).length,
    'Cocok/Ditemukan': myReports.filter((r) => matchesStudentFilter(r, 'Cocok/Ditemukan')).length,
    Dikembalikan: myReports.filter((r) => matchesStudentFilter(r, 'Dikembalikan')).length,
    Ditutup: myReports.filter((r) => matchesStudentFilter(r, 'Ditutup')).length,
  };
  const filteredReports = myReports.filter((r) => matchesStudentFilter(r, studentDashState.filter));

  let bodyHtml = '';
  if (myReports.length === 0) {
    bodyHtml = `
      <div class="flex-col items-center justify-center px-6 py-12 text-center">
        ${renderEmptyMagnifierSvg()}
        <p class="mt-3 font-display text-base font-bold text-ink">Belum ada laporan pribadi</p>
        <p class="mt-1 text-xs text-muted">
          Klik tombol Buat Laporan Baru jika Anda kehilangan atau menemukan barang di kampus.
        </p>
      </div>
    `;
  } else if (filteredReports.length === 0) {
    const label = STUDENT_FILTER_PILLS.find((p) => p.key === studentDashState.filter)?.label || 'filter ini';
    bodyHtml = `
      <div class="flex-col items-center justify-center px-6 py-10 text-center">
        ${renderEmptyMagnifierSvg()}
        <p class="mt-3 font-display text-base font-bold text-ink">Data tidak ditemukan</p>
        <p class="mt-1 text-xs text-muted">Tidak ada laporan Anda pada status "${escHtml(label)}".</p>
        <button type="button" data-dash-filter="semua" class="secondary-btn admin-btn-sm mt-4">
          Reset Semua Filter (${myReports.length})
        </button>
      </div>
    `;
  } else {
    bodyHtml = `
      <div class="data-table-wrap">
        <table class="admin-table" style="min-width:740px;">
          <thead>
            <tr>
              <th>Kode &amp; Waktu</th>
              <th>Barang</th>
              <th>Lokasi &amp; Tanggal</th>
              <th>Verifikasi</th>
              <th>Status</th>
              <th class="text-right">Aksi</th>
            </tr>
          </thead>
          <tbody>
            ${filteredReports
              .map((r) => {
                const isClosed = r.status === 'Dikembalikan' || r.status === 'Ditutup';
                return `
                  <tr>
                    <td>
                      <span class="font-mono-id text-xs font-bold text-ink">#${escHtml(r.kode_laporan)}</span>
                      <p class="meta-mono mt-1">${escHtml(formatRelativeTimeID(r.dibuat, r.tanggal))}</p>
                    </td>
                    <td>
                      <button type="button" data-dash-inspect="${r.id_laporan}" class="text-left text-sm font-semibold text-ink text-link-plain" style="min-height:auto;">
                        ${escHtml(r.nama_barang)}
                      </button>
                      <p class="meta-mono">${escHtml(r.tipe)} · ${escHtml(r.kategori_nama || '-')}</p>
                    </td>
                    <td>
                      <p class="text-xs font-semibold text-ink">${escHtml(r.gedung)}</p>
                      <p class="meta-mono">${escHtml(r.lokasi)} · ${escHtml(formatTanggalID(r.tanggal))}</p>
                    </td>
                    <td>
                      <div class="flex-col gap-1-5" style="max-width:240px;">
                        ${renderVerifBadge(r.verifikasi)}
                        ${
                          r.verifikasi === 'Tidak Valid' || r.catatan_admin
                            ? `<div class="rejection-note-box" role="note">
                                ${icons.alertCircle('icon-14 shrink-0')}
                                <div class="min-w-0">
                                  <span class="rejection-note-box__title">Catatan Petugas:</span>
                                  <span>${escHtml(r.catatan_admin || 'Laporan perlu diperbaiki sesuai arahan petugas.')}</span>
                                </div>
                              </div>`
                            : ''
                        }
                      </div>
                    </td>
                    <td>${renderCaseStatusBadge(r.status)}</td>
                    <td class="text-right">
                      <div class="admin-row-actions">
                        <button
                          type="button"
                          data-dash-inspect="${r.id_laporan}"
                          class="admin-icon-btn"
                          title="Detail laporan"
                          aria-label="Detail laporan #${escHtml(r.kode_laporan)}"
                        >
                          ${icons.eye('icon-15')}
                        </button>
                        ${
                          !isClosed
                            ? `<button
                                type="button"
                                data-dash-edit="${r.id_laporan}"
                                class="admin-icon-btn"
                                title="${r.verifikasi === 'Tidak Valid' ? 'Perbaiki laporan' : 'Edit laporan'}"
                                aria-label="Edit laporan #${escHtml(r.kode_laporan)}"
                              >
                                ${icons.edit3('icon-15')}
                              </button>`
                            : ''
                        }
                        <button
                          type="button"
                          data-dash-delete="${r.id_laporan}"
                          class="admin-icon-btn admin-icon-btn--danger"
                          title="Hapus laporan"
                          aria-label="Hapus laporan #${escHtml(r.kode_laporan)}"
                        >
                          ${icons.trash2('icon-15')}
                        </button>
                      </div>
                    </td>
                  </tr>
                `;
              })
              .join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  return `
    <div class="admin-panel-card">
      <div class="dash-filter-bar" role="group" aria-label="Filter status laporan saya" data-dash-filter-bar>
        ${STUDENT_FILTER_PILLS.map((pill) => {
          const active = studentDashState.filter === pill.key;
          return `
            <button
              type="button"
              data-dash-filter="${pill.key}"
              aria-pressed="${active ? 'true' : 'false'}"
              class="dash-filter-pill ${active ? 'is-active' : ''}"
            >
              <span>${pill.label}</span>
              <span class="font-mono-id dash-filter-pill__count">${filterCounts[pill.key]}</span>
            </button>
          `;
        }).join('')}
      </div>
      ${bodyHtml}
    </div>
  `;
}

function renderStudentClaimsTab(myClaims, reportsById) {
  if (myClaims.length === 0) {
    return `
      <div class="admin-panel-card admin-calm-empty">
        <div class="admin-calm-empty__icon">${icons.fileText('icon-24')}</div>
        <h2 class="admin-calm-empty__title">Belum ada pengajuan klaim</h2>
        <p class="admin-calm-empty__desc">
          Buka detail barang berstatus Ditemukan pada halaman Feed untuk mengajukan klaim kepemilikan.
        </p>
        <button type="button" data-dash-back class="secondary-btn admin-btn-sm mt-4">
          Jelajahi Feed Barang
        </button>
      </div>
    `;
  }

  return `
    <div class="admin-panel-card">
      <ul class="divide-y">
        ${myClaims
          .map((c) => {
            const rep = reportsById.get(c.id_laporan);
            const prog = claimProgress(c, rep);
            return `
              <li class="claim-history-row">
                <div class="claim-history-row__top">
                  <div class="min-w-0 flex-1">
                    <div class="flex flex-wrap items-center gap-2">
                      <span class="font-mono-id text-xs font-bold text-ink">${escHtml(c.kode)}</span>
                      <span class="meta-mono">#${escHtml(rep?.kode_laporan ?? '-')}</span>
                      ${renderClaimStatusBadge(c.status)}
                    </div>
                    <p class="mt-1 text-sm font-bold text-ink">${escHtml(rep?.nama_barang ?? 'Laporan telah dihapus')}</p>
                    <p class="meta-mono mt-1">
                      Diajukan: ${escHtml(formatDateTimeShortID(c.diajukan))}
                      ${
                        c.diputuskan
                          ? ` · Diputuskan: ${escHtml(formatDateTimeShortID(c.diputuskan))}`
                          : ` · ${escHtml(formatRelativeTimeID(c.diajukan))}`
                      }
                    </p>
                  </div>

                  <div class="flex flex-col gap-3 sm-row sm-items-center mt-2">
                    <div style="min-width:210px;">
                      ${renderStatusTracker(prog.completed, `Status ${c.kode}`, true)}
                    </div>
                    ${
                      rep
                        ? `<div class="flex items-center gap-2 shrink-0">
                            <button type="button" data-dash-claim-print="${c.id_klaim}" class="primary-btn admin-btn-sm">
                              ${icons.printer('icon-14')}
                              <span>Cetak Bukti Klaim</span>
                            </button>
                            <button type="button" data-dash-inspect="${rep.id_laporan}" class="secondary-btn admin-btn-sm">
                              Detail
                            </button>
                          </div>`
                        : ''
                    }
                  </div>
                </div>
                ${
                  c.catatan
                    ? `<div class="rejection-note-box ${c.status === 'Disetujui' ? 'rejection-note-box--ok' : ''}" role="note">
                        ${c.status === 'Disetujui' ? icons.checkCircle2('icon-16 shrink-0') : icons.alertCircle('icon-16 shrink-0')}
                        <div class="min-w-0">
                          <span class="rejection-note-box__title">Catatan Pos Keamanan:</span>
                          <span>${escHtml(c.catatan)}</span>
                        </div>
                      </div>`
                    : ''
                }
              </li>
            `;
          })
          .join('')}
      </ul>
    </div>
  `;
}

/* ==================== MAHASISWA ACTIVITY HUB ==================== */
export function renderStudentDashboard(state) {
  const session = state.session;
  if (!session) return '';

  const allReports = state.allReports || [];
  const myReports = allReports.filter((r) => r.pelapor?.nim === session.nim);
  const myClaims = (state.claims || []).filter((c) => c.nim === session.nim);
  const reportsById = new Map(allReports.map((r) => [r.id_laporan, r]));
  const activeTab = studentDashState.tab === 'klaim' ? 'klaim' : 'laporan';
  const pendingClaims = myClaims.filter((c) => (c.status || 'Menunggu') === 'Menunggu').length;

  return `
    <main class="page-container admin-wrap" data-student-dash>
      <header class="admin-page-head">
        <div class="min-w-0">
          <h1 class="admin-page-title">Laporan Saya</h1>
          <p class="admin-page-subtitle">
            Kelola laporan pribadi Anda (<span class="font-mono-id">NIM ${escHtml(session.nim)}</span>) dan pantau status klaim kepemilikan.
          </p>
        </div>
        <button type="button" data-dash-new-report class="primary-btn admin-btn-sm">
          ${icons.plus('icon-15')}
          <span>Buat Laporan Baru</span>
        </button>
      </header>

      <nav class="admin-tabs no-print" aria-label="Menu aktivitas mahasiswa">
        <button
          type="button"
          data-dash-tab="laporan"
          ${activeTab === 'laporan' ? 'aria-current="page"' : ''}
          class="admin-tab-btn ${activeTab === 'laporan' ? 'is-active' : ''}"
        >
          <span>Laporan Saya</span>
          <span class="dash-tab-count font-mono-id">${myReports.length}</span>
        </button>
        <button
          type="button"
          data-dash-tab="klaim"
          ${activeTab === 'klaim' ? 'aria-current="page"' : ''}
          class="admin-tab-btn ${activeTab === 'klaim' ? 'is-active' : ''}"
        >
          <span>Klaim Saya</span>
          ${
            pendingClaims > 0
              ? `<span class="admin-tab-dot font-mono-id">${myClaims.length}</span>`
              : `<span class="dash-tab-count font-mono-id">${myClaims.length}</span>`
          }
        </button>
      </nav>

      ${activeTab === 'laporan' ? renderStudentReportsTab(myReports) : renderStudentClaimsTab(myClaims, reportsById)}
    </main>
  `;
}

export function bindStudentDashboard(container, state, handlers) {
  const root = container.querySelector('[data-student-dash]');
  if (!root) return;

  const rerender = () => {
    container.innerHTML = renderStudentDashboard(state);
    bindStudentDashboard(container, state, handlers);
  };

  root.querySelectorAll('[data-dash-back]').forEach((btn) => {
    btn.addEventListener('click', () => handlers.onBackToFeed());
  });

  const newBtn = root.querySelector('[data-dash-new-report]');
  if (newBtn) newBtn.addEventListener('click', () => handlers.onOpenNewReport());

  root.querySelectorAll('[data-dash-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.getAttribute('data-dash-tab');
      if (studentDashState.tab === next) return;
      studentDashState.tab = next;
      rerender();
    });
  });

  root.querySelectorAll('[data-dash-inspect]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = Number(btn.getAttribute('data-dash-inspect'));
      if (id) handlers.onInspectReport(id);
    });
  });

  root.querySelectorAll('[data-dash-edit]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = Number(btn.getAttribute('data-dash-edit'));
      const r = state.allReports.find((item) => item.id_laporan === id);
      if (r) handlers.onEditReport(r);
    });
  });

  root.querySelectorAll('[data-dash-delete]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = Number(btn.getAttribute('data-dash-delete'));
      const r = state.allReports.find((item) => item.id_laporan === id);
      if (r) handlers.onRequestDeleteReport?.(r);
    });
  });

  root.querySelectorAll('[data-dash-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextFilter = btn.getAttribute('data-dash-filter') || 'semua';
      if (studentDashState.filter === nextFilter) return;
      studentDashState.filter = nextFilter;
      rerender();
    });
  });

  root.querySelectorAll('[data-dash-claim-print]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const claimId = Number(btn.getAttribute('data-dash-claim-print'));
      const claim = (state.claims || []).find((c) => c.id_klaim === claimId);
      const report = claim ? (state.allReports || []).find((r) => r.id_laporan === claim.id_laporan) : null;
      if (claim && report) {
        const p = claimProgress(claim, report);
        if (!printClaimProof(report, claim, p.completed)) {
          handlers.onNotify?.('Pop-up diblokir browser. Izinkan pop-up untuk mencetak PDF.', 'err');
        }
      }
    });
  });
}

/* ==================== SHARED EXCEL-READY CSV EXPORT (UTF-8 BOM) ==================== */
export function buildReportsCSV(reports = []) {
  const headers = [
    'Kode Laporan',
    'Nama Barang',
    'Tipe',
    'Kategori',
    'Gedung',
    'Lokasi Detail',
    'Tanggal',
    'Ciri / Deskripsi',
    'Pelapor',
    'Status Verifikasi',
    'Status Kasus',
  ];
  const escapeCell = (val) => {
    const clean = String(val ?? '').replace(/\r?\n/g, ' ').trim();
    return `"${clean.replace(/"/g, '""')}"`;
  };
  const lines = [
    headers.map(escapeCell).join(','),
    ...(reports || []).map((r) => {
      const pelNama = typeof r.pelapor === 'object' ? r.pelapor?.nama : r.pelapor;
      const pelNim = typeof r.pelapor === 'object' ? r.pelapor?.nim : r.nim;
      const pelaporLabel = pelNama
        ? pelNim && pelNim !== '••••••••••'
          ? `${pelNama} (${pelNim})`
          : pelNama
        : '-';
      return [
        `#${r.kode_laporan || ''}`,
        r.nama_barang || '',
        r.tipe || '',
        r.kategori_nama || r.kategori || '',
        r.gedung || '',
        r.lokasi || '',
        r.tanggal || '',
        r.ciri || '',
        pelaporLabel,
        r.verifikasi || '',
        r.status || '',
      ]
        .map(escapeCell)
        .join(',');
    }),
  ];
  // UTF-8 BOM (\uFEFF) ensures Microsoft Excel opens Indonesian characters & symbols cleanly
  return `\uFEFF${lines.join('\r\n')}`;
}

export function exportReportsCSV(reports) {
  const csvContent = buildReportsCSV(reports);
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `rekap-findit-polibatam-${todayISO()}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
