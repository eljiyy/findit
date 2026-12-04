// Student Dashboard & DualRole Embedded Admin Tabs (Moderasi, Master Kategori, Data Pelapor, Rekap)

import { icons, renderClayBadge } from '../icons.js';
import { escHtml, printClaimProof, printRekap } from '../printDocs.js';
import {
  STATUS_OPTIONS,
  computeRekapLocal,
  formatDateTimeShortID,
  formatRelativeTimeID,
  formatTanggalID,
  isValidKontak,
  todayISO,
} from '../state.js';
import { renderCaseStatusBadge, renderEmptyMagnifierSvg, renderStatusTracker, renderVerifBadge } from '../ui.js';
import { claimProgress } from './claimStatusBar.js';

const CLAY_KEYS = [
  { value: 'electronics', label: 'Elektronik' },
  { value: 'idcard', label: 'Kartu / Dokumen' },
  { value: 'wallet', label: 'Dompet' },
  { value: 'keys', label: 'Kunci' },
  { value: 'tumbler', label: 'Tumbler' },
  { value: 'backpack', label: 'Tas' },
  { value: 'other', label: 'Lainnya' },
];

export const adminSubState = {
  modQuery: '',
  modStatus: '',
  rejectTarget: null,
  rejectReason: '',
  katEditId: null,
  katNama: '',
  katClay: 'other',
  katSaving: false,
  pelEditId: null,
  pelNama: '',
  pelNim: '',
  pelKontak: '',
  pelSaving: false,
  pelSearch: '',
  fromDate: '',
  toDate: '',
};

const STUDENT_FILTER_PILLS = [
  { key: 'semua', label: 'Semua' },
  { key: 'Aktif', label: 'Aktif' },
  { key: 'Cocok/Ditemukan', label: 'Cocok/Ditemukan' },
  { key: 'Dikembalikan', label: 'Dikembalikan' },
  { key: 'Ditutup', label: 'Ditutup' },
  { key: 'menunggu', label: 'Menunggu Verifikasi' },
];

const studentDashState = {
  filter: 'semua',
};

function matchesStudentFilter(r, filterKey) {
  if (filterKey === 'menunggu') return r.verifikasi === 'Menunggu';
  if (STATUS_OPTIONS.includes(filterKey)) return r.status === filterKey;
  return true;
}

function renderStudentReportsBody(myReports, filteredReports, filterKey) {
  if (myReports.length === 0) {
    return `
      <div class="flex-col items-center justify-center px-6 py-12 text-center">
        ${renderEmptyMagnifierSvg()}
        <p class="mt-3 font-display text-base font-bold text-ink">Belum ada laporan pribadi</p>
        <p class="mt-1 text-xs text-muted">
          Klik tombol Buat Laporan Baru jika Anda kehilangan atau menemukan barang di kampus.
        </p>
      </div>
    `;
  }

  if (filteredReports.length === 0) {
    const label = STUDENT_FILTER_PILLS.find((p) => p.key === filterKey)?.label || 'filter ini';
    return `
      <div class="flex-col items-center justify-center px-6 py-10 text-center">
        ${renderEmptyMagnifierSvg()}
        <p class="mt-3 font-display text-base font-bold text-ink">Data tidak ditemukan</p>
        <p class="mt-1 text-xs text-muted">Tidak ada laporan Anda pada filter "${escHtml(label)}".</p>
        <button type="button" data-dash-filter="semua" class="secondary-btn mt-4 px-4 text-xs font-semibold">
          Reset Semua Filter (${myReports.length})
        </button>
      </div>
    `;
  }

  return `
    <div class="data-table-wrap">
      <table class="data-table data-table--sm data-table--hover" style="min-width:740px;">
        <thead>
          <tr>
            <th class="th-pad-lg">Kode &amp; Waktu</th>
            <th class="th-pad-lg">Barang</th>
            <th class="th-pad-lg">Lokasi &amp; Tanggal</th>
            <th class="th-pad-lg">Verifikasi &amp; Catatan</th>
            <th class="th-pad-lg">Status</th>
            <th class="th-pad-lg text-right">Aksi</th>
          </tr>
        </thead>
        <tbody>
          ${filteredReports
            .map(
              (r) => `
              <tr>
                <td class="td-pad-lg">
                  <span class="font-mono-id text-xs font-bold text-ink">#${escHtml(r.kode_laporan)}</span>
                  <div class="status-log-meta mt-1">
                    <span>${escHtml(formatDateTimeShortID(r.dibuat, r.tanggal))}</span>
                  </div>
                  <p class="meta-mono">${escHtml(formatRelativeTimeID(r.dibuat, r.tanggal))}</p>
                </td>
                <td class="td-pad-lg">
                  <button type="button" data-dash-inspect="${r.id_laporan}" class="text-left font-semibold text-ink text-link-plain" style="min-height:auto;">
                    ${escHtml(r.nama_barang)}
                  </button>
                  <p class="text-xs text-muted">${escHtml(r.tipe)} · ${escHtml(r.kategori_nama)}</p>
                </td>
                <td class="td-pad-lg text-xs text-ink">
                  <p class="font-semibold text-ink">${escHtml(r.gedung)}</p>
                  <p class="text-muted">${escHtml(r.lokasi)}</p>
                  <p class="font-mono-id text-muted mt-1">${escHtml(formatTanggalID(r.tanggal))}</p>
                </td>
                <td class="td-pad-lg">
                  <div class="flex-col gap-2" style="max-width:260px;">
                    ${renderVerifBadge(r.verifikasi)}
                    ${
                      r.verifikasi === 'Tidak Valid' || r.catatan_admin
                        ? `<div class="rejection-note-box" role="note">
                            ${icons.alertCircle('icon-14 shrink-0')}
                            <div class="min-w-0">
                              <span class="rejection-note-box__title">Catatan Pos Keamanan:</span>
                              <span>${escHtml(r.catatan_admin || 'Laporan perlu diperbaiki sesuai arahan petugas.')}</span>
                            </div>
                          </div>`
                        : `<span class="status-log-meta">${
                            r.verifikasi === 'Valid' ? 'Terverifikasi petugas' : 'Menunggu pemeriksaan petugas'
                          }</span>`
                    }
                  </div>
                </td>
                <td class="td-pad-lg">${renderCaseStatusBadge(r.status)}</td>
                <td class="td-pad-lg text-right">
                  <div class="inline-flex items-center justify-end gap-2">
                    <button type="button" data-dash-edit="${r.id_laporan}" class="secondary-btn px-3 text-xs font-semibold">
                      ${icons.edit3('icon-14')}
                      <span>${r.verifikasi === 'Tidak Valid' ? 'Perbaiki' : 'Edit'}</span>
                    </button>
                    <button
                      type="button"
                      data-dash-delete="${r.id_laporan}"
                      class="danger-outline-btn px-3 text-xs font-semibold"
                      style="min-height:36px;height:36px;"
                      aria-label="Hapus laporan #${escHtml(r.kode_laporan)}"
                    >
                      ${icons.trash2('icon-14')}
                      <span>Hapus</span>
                    </button>
                  </div>
                </td>
              </tr>
            `
            )
            .join('')}
        </tbody>
      </table>
    </div>
  `;
}

/* ==================== MAHASISWA DASHBOARD ==================== */
export function renderStudentDashboard(state) {
  const session = state.session;
  if (!session) return '';

  const allReports = state.allReports || [];
  const myReports = allReports.filter((r) => r.pelapor?.nim === session.nim);
  const myClaims = (state.claims || []).filter((c) => c.nim === session.nim);
  const reportsById = new Map(allReports.map((r) => [r.id_laporan, r]));

  const mAktif = myReports.filter((r) => r.status === 'Aktif').length;
  const mCocok = myReports.filter((r) => r.status === 'Cocok/Ditemukan').length;
  const mSelesai = myReports.filter(
    (r) => r.status === 'Dikembalikan' || r.status === 'Ditutup'
  ).length;

  const filterCounts = {
    semua: myReports.length,
    Aktif: myReports.filter((r) => matchesStudentFilter(r, 'Aktif')).length,
    'Cocok/Ditemukan': myReports.filter((r) => matchesStudentFilter(r, 'Cocok/Ditemukan')).length,
    Dikembalikan: myReports.filter((r) => matchesStudentFilter(r, 'Dikembalikan')).length,
    Ditutup: myReports.filter((r) => matchesStudentFilter(r, 'Ditutup')).length,
    menunggu: myReports.filter((r) => matchesStudentFilter(r, 'menunggu')).length,
  };
  const filteredReports = myReports.filter((r) => matchesStudentFilter(r, studentDashState.filter));

  return `
    <div class="page-container dashboard-wrap" data-student-dash>
      <div class="app-card flex flex-col justify-between gap-4 p-6 sm-row sm-items-center">
        <div>
          <button type="button" data-dash-back class="text-link-plain text-xs font-bold" style="min-height:36px;">
            ${icons.arrowLeft('icon-14')}
            <span>Kembali ke Beranda</span>
          </button>
          <h1 class="mt-1 font-display text-2xl font-extrabold tracking-editorial text-ink">
            Dashboard Mahasiswa · ${escHtml(session.nama)}
          </h1>
          <p class="mt-1 text-sm text-muted">
            NIM <span class="font-mono-id font-semibold text-ink">${escHtml(session.nim)}</span> · Kelola laporan dan pantau riwayat verifikasi Anda.
          </p>
        </div>
        <button type="button" data-dash-new-report class="primary-btn px-4 text-sm">
          ${icons.plus('icon-16')}
          <span>Buat Laporan Baru</span>
        </button>
      </div>

      <div class="grid-4-kpi">
        ${[
          { label: 'Laporan Saya', value: myReports.length, tone: 'text-ink' },
          { label: 'Status Aktif', value: mAktif, tone: 'text-rose' },
          { label: 'Cocok / Ditemukan', value: mCocok, tone: 'text-amber' },
          { label: 'Selesai / Dikembalikan', value: mSelesai, tone: 'text-emerald' },
        ]
          .map(
            (k) => `
            <div class="app-card" style="padding:14px 16px;">
              <p class="font-mono-id text-xs font-semibold uppercase-track text-muted" style="font-size:11px;">${k.label}</p>
              <p class="font-mono-id kpi-stat-val mt-1 ${k.tone}">${k.value}</p>
            </div>
          `
          )
          .join('')}
      </div>

      <div class="app-card overflow-hidden">
        <div class="flex flex-col justify-between gap-2 border-b px-6 py-4 sm-row sm-items-center">
          <div>
            <h2 class="font-display text-base font-bold text-ink">Riwayat Laporan Milik Anda</h2>
            <p class="text-xs text-muted">
              Hak akses Mahasiswa: Anda hanya dapat mengubah atau merevisi laporan milik Anda sendiri.
            </p>
          </div>
          <span class="inline-flex w-fit items-center gap-1-5 rounded-lg border-all bg-surface px-3 text-xs font-semibold text-ink" style="padding-top:6px;padding-bottom:6px;">
            ${icons.lock('icon-14')}
            <span>Data Terisolasi</span>
          </span>
        </div>

        <div class="dash-filter-bar" role="group" aria-label="Filter cepat laporan saya" data-dash-filter-bar>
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

        <div data-dash-reports-body>
          ${renderStudentReportsBody(myReports, filteredReports, studentDashState.filter)}
        </div>
      </div>

      ${
        myClaims.length > 0
          ? `<div class="app-card overflow-hidden">
              <div class="flex flex-col justify-between gap-2 border-b px-6 py-4 sm-row sm-items-center">
                <div>
                  <h2 class="font-display text-base font-bold text-ink">Log Riwayat Status Klaim Saya</h2>
                  <p class="text-xs text-muted">
                    Pantau tahapan verifikasi, waktu keputusan, dan catatan Pos Keamanan untuk setiap klaim Anda.
                  </p>
                </div>
                <span class="font-mono-id text-xs font-semibold text-ink">${myClaims.length} klaim</span>
              </div>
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
                              <span class="badge-status ${prog.tone}">${escHtml(prog.label)}</span>
                            </div>
                            <p class="mt-1 text-sm font-bold text-ink">${escHtml(rep?.nama_barang ?? 'Laporan telah dihapus')}</p>
                            <div class="status-log-meta mt-1">
                              <span>Diajukan: ${escHtml(formatDateTimeShortID(c.diajukan))}</span>
                              ${
                                c.diputuskan
                                  ? `<span>·</span><span>${c.status === 'Ditolak' ? 'Ditolak' : 'Diputuskan'}: ${escHtml(formatDateTimeShortID(c.diputuskan))}</span>`
                                  : `<span>·</span><span>${escHtml(formatRelativeTimeID(c.diajukan))}</span>`
                              }
                            </div>
                          </div>
                          <div class="flex flex-col gap-3 sm-row sm-items-center mt-2">
                            <div style="min-width:220px;">
                              ${renderStatusTracker(prog.completed, `Status ${c.kode}`, true)}
                            </div>
                            ${
                              rep
                                ? `<div class="flex items-center gap-3 shrink-0">
                                    <button type="button" data-dash-claim-print="${c.id_klaim}" class="text-link-btn text-xs">
                                      Cetak PDF
                                    </button>
                                    <button type="button" data-dash-inspect="${rep.id_laporan}" class="secondary-btn px-3 text-xs font-semibold">
                                      Detail
                                    </button>
                                  </div>`
                                : ''
                            }
                          </div>
                        </div>
                        ${
                          c.status === 'Ditolak'
                            ? `<div class="rejection-note-box" role="note">
                                ${icons.alertCircle('icon-16 shrink-0')}
                                <div class="min-w-0">
                                  <span class="rejection-note-box__title">Alasan Penolakan Pos Keamanan:</span>
                                  <span>${escHtml(c.catatan || 'Bukti verifikasi belum sesuai dengan data fisik barang di Pos Keamanan.')}</span>
                                </div>
                              </div>`
                            : ''
                        }
                      </li>
                    `;
                  })
                  .join('')}
              </ul>
            </div>`
          : ''
      }
    </div>
  `;
}

export function bindStudentDashboard(container, state, handlers) {
  const root = container.querySelector('[data-student-dash]');
  if (!root) return;

  const backBtn = root.querySelector('[data-dash-back]');
  if (backBtn) backBtn.addEventListener('click', () => handlers.onBackToFeed());

  const newBtn = root.querySelector('[data-dash-new-report]');
  if (newBtn) newBtn.addEventListener('click', () => handlers.onOpenNewReport());

  const bindReportRowActions = (scopeEl) => {
    scopeEl.querySelectorAll('[data-dash-inspect]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = Number(btn.getAttribute('data-dash-inspect'));
        if (id) handlers.onInspectReport(id);
      });
    });

    scopeEl.querySelectorAll('[data-dash-edit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = Number(btn.getAttribute('data-dash-edit'));
        const r = state.allReports.find((item) => item.id_laporan === id);
        if (r) handlers.onEditReport(r);
      });
    });

    scopeEl.querySelectorAll('[data-dash-delete]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = Number(btn.getAttribute('data-dash-delete'));
        const r = state.allReports.find((item) => item.id_laporan === id);
        if (r) handlers.onRequestDeleteReport?.(r);
      });
    });

    scopeEl.querySelectorAll('[data-dash-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextFilter = btn.getAttribute('data-dash-filter') || 'semua';
        if (studentDashState.filter === nextFilter) return;
        studentDashState.filter = nextFilter;
        container.innerHTML = renderStudentDashboard(state);
        bindStudentDashboard(container, state, handlers);
      });
    });
  };

  bindReportRowActions(root);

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

/* ==================== ADMIN EMBEDDED TABS (MODERASI / KATEGORI / PELAPOR / REKAP) ==================== */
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

function getFilteredModReports(reports) {
  const q = adminSubState.modQuery.trim().toLowerCase();
  return reports.filter(
    (r) =>
      (!adminSubState.modStatus || r.status === adminSubState.modStatus) &&
      (!q ||
        [r.kode_laporan, r.nama_barang, r.kategori_nama, r.gedung, r.lokasi, r.pelapor?.nama]
          .join(' ')
          .toLowerCase()
          .includes(q))
  );
}

function renderModerasiRows(filteredMod) {
  if (filteredMod.length === 0) {
    return `
      <div class="flex-col items-center justify-center px-6 py-12 text-center">
        ${renderEmptyMagnifierSvg()}
        <p class="mt-3 font-display text-base font-bold text-ink">Data tidak ditemukan</p>
        <p class="mt-1 text-xs text-muted">Tidak ada laporan yang cocok dengan kata kunci atau status terpilih.</p>
        <button type="button" data-mod-reset-filter class="secondary-btn mt-4 px-4 text-xs font-semibold">
          Reset Semua Filter
        </button>
      </div>
    `;
  }

  return `
    <div class="data-table-wrap">
      <table class="data-table data-table--hover" style="min-width:920px;">
        <thead>
          <tr>
            <th class="th-pad">Kode</th>
            <th class="th-pad">Barang &amp; Kategori</th>
            <th class="th-pad">Pelapor &amp; Kontak</th>
            <th class="th-pad">Verifikasi Cepat</th>
            <th class="th-pad">Status Kasus</th>
            <th class="th-pad text-right">Aksi</th>
          </tr>
        </thead>
        <tbody>
          ${filteredMod
            .map(
              (r) => `
              <tr>
                <td class="font-mono-id td-pad font-bold text-ink">#${escHtml(r.kode_laporan)}</td>
                <td class="td-pad">
                  <button type="button" data-mod-inspect="${r.id_laporan}" class="text-left text-sm font-bold text-ink text-link-plain" style="min-height:auto;">
                    ${escHtml(r.nama_barang)}
                  </button>
                  <p class="mt-1 text-xs text-ink">
                    <span class="font-semibold ${r.tipe === 'Hilang' ? 'text-rose' : 'text-emerald'}">${escHtml(r.tipe)}</span>
                    · ${escHtml(r.kategori_nama)} · ${escHtml(r.gedung)}
                  </p>
                </td>
                <td class="td-pad">
                  <p class="font-semibold text-ink">${escHtml(r.pelapor?.nama)}</p>
                  <p class="font-mono-id text-xs text-ink">${escHtml(r.kontak)}</p>
                </td>
                <td class="td-pad">
                  <div class="flex items-center gap-2">
                    <button type="button" data-mod-valid="${r.id_laporan}" class="verif-btn verif-btn--valid ${r.verifikasi === 'Valid' ? 'is-active' : ''}">
                      ${icons.check('icon-14')}
                      <span>Valid</span>
                    </button>
                    <button type="button" data-mod-reject="${r.id_laporan}" class="verif-btn verif-btn--invalid ${r.verifikasi === 'Tidak Valid' ? 'is-active' : ''}">
                      ${icons.xCircle('icon-14')}
                      <span>Tolak</span>
                    </button>
                  </div>
                </td>
                <td class="td-pad">
                  <select data-mod-status-select="${r.id_laporan}" class="field-input text-xs font-semibold" style="height:40px;width:auto;">
                    ${STATUS_OPTIONS.map(
                      (s) => `<option value="${s}" ${r.status === s ? 'selected' : ''}>${s}</option>`
                    ).join('')}
                  </select>
                </td>
                <td class="td-pad text-right">
                  <div class="inline-flex items-center gap-2">
                    <button type="button" data-mod-edit="${r.id_laporan}" class="action-sq-btn" title="Edit laporan" aria-label="Edit laporan">
                      ${icons.edit3('icon-16')}
                    </button>
                    <button type="button" data-mod-delete="${r.id_laporan}" class="action-sq-btn action-sq-btn--danger" title="Hapus laporan" aria-label="Hapus laporan">
                      ${icons.trash2('icon-16')}
                    </button>
                  </div>
                </td>
              </tr>
            `
            )
            .join('')}
        </tbody>
      </table>
    </div>
  `;
}

function renderPelaporRows(pelaporList, reports) {
  const q = adminSubState.pelSearch.toLowerCase().trim();
  const rows = pelaporList.filter(
    (p) => !q || p.nama.toLowerCase().includes(q) || p.nim.toLowerCase().includes(q) || (p.kontak || '').toLowerCase().includes(q)
  );
  if (rows.length === 0) {
    return `
      <tr>
        <td colspan="5" class="td-pad-lg py-10 text-center">
          <div class="flex-col items-center justify-center">
            ${renderEmptyMagnifierSvg()}
            <p class="mt-3 font-display text-sm font-bold text-ink">Data tidak ditemukan</p>
            <p class="mt-1 text-xs text-muted">Tidak ada pelapor yang cocok dengan pencarian Anda.</p>
            ${
              q
                ? `<button type="button" data-pel-reset-filter class="secondary-btn mt-3 px-4 text-xs font-semibold">Reset Semua Filter</button>`
                : ''
            }
          </div>
        </td>
      </tr>
    `;
  }
  return rows
    .map((p) => {
      const used = reports.filter((l) => Number(l.id_pelapor) === Number(p.id_pelapor)).length;
      return `
        <tr>
          <td class="td-pad-lg font-bold text-ink">${escHtml(p.nama)}</td>
          <td class="font-mono-id td-pad-lg text-ink">${escHtml(p.nim)}</td>
          <td class="td-pad-lg text-ink">${escHtml(p.kontak)}</td>
          <td class="td-pad-lg">
            <span class="font-mono-id rounded-lg border-all bg-hairline px-3 font-semibold text-ink" style="padding-top:4px;padding-bottom:4px;">
              ${used}
            </span>
          </td>
          <td class="td-pad-lg text-right">
            <div class="inline-flex gap-2">
              <button type="button" data-pel-edit="${p.id_pelapor}" class="action-sq-btn" aria-label="Edit pelapor ${escHtml(p.nama)}">
                ${icons.edit3('icon-16')}
              </button>
              <button type="button" data-pel-delete="${p.id_pelapor}" class="action-sq-btn action-sq-btn--danger" aria-label="Hapus pelapor ${escHtml(p.nama)}">
                ${icons.trash2('icon-16')}
              </button>
            </div>
          </td>
        </tr>
      `;
    })
    .join('');
}

export function renderEmbeddedAdminTab(tab, state) {
  const reports = state.allReports || [];
  const kategori = state.kategori || [];
  const pelapor = state.pelapor || [];

  if (tab === 'moderasi') {
    const filteredMod = getFilteredModReports(reports);
    return `
      <div class="flex-col gap-6" data-embedded-tab="moderasi">
        <div class="app-card overflow-hidden">
          <div class="flex flex-col justify-between gap-3 border-b p-4 sm-row sm-items-center" style="padding:1.25rem 1.5rem;">
            <div class="search-wrap flex-1" style="max-width:28rem;">
              ${icons.search('search-wrap__icon')}
              <input
                type="text"
                id="mod-search-input"
                value="${escHtml(adminSubState.modQuery)}"
                placeholder="Filter nama barang, #FND, gedung, atau pelapor..."
                class="field-input text-xs"
                style="padding-left:2.5rem;"
              />
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <select id="mod-status-select" class="field-input text-xs font-semibold" style="width:auto;">
                <option value="">Semua Status</option>
                ${STATUS_OPTIONS.map(
                  (s) => `<option value="${s}" ${adminSubState.modStatus === s ? 'selected' : ''}>${s}</option>`
                ).join('')}
              </select>
              <button type="button" data-mod-new class="primary-btn px-4 text-xs font-bold">
                ${icons.plus('icon-16')}
                <span>Tambah</span>
              </button>
              <button type="button" data-admin-reset-seed class="secondary-btn px-3 text-xs font-semibold">
                ${icons.refreshCw('icon-14')}
                <span>Reset Seed</span>
              </button>
            </div>
          </div>

          <div data-mod-table-wrap>
            ${renderModerasiRows(filteredMod)}
          </div>
        </div>

        ${
          adminSubState.rejectTarget
            ? `<div class="modal-backdrop" role="dialog" aria-modal="true" data-reject-modal>
                <div class="app-card modal-card">
                  <h3 class="font-display text-base font-bold text-ink">
                    Tandai Laporan #${escHtml(adminSubState.rejectTarget.kode_laporan)} Tidak Valid
                  </h3>
                  <p class="mt-1 text-xs leading-5 text-ink">
                    Berikan alasan penolakan agar mahasiswa dapat merevisi laporannya.
                  </p>
                  <textarea
                    rows="3"
                    id="mod-reject-reason"
                    placeholder="Contoh: Foto buram dan lokasi gedung belum spesifik..."
                    class="field-textarea mt-3 text-xs"
                  >${escHtml(adminSubState.rejectReason)}</textarea>
                  <div class="mt-4 flex flex-col gap-2 sm-row sm-justify-end">
                    <button type="button" data-reject-cancel class="secondary-btn px-4 text-xs font-semibold">Batal</button>
                    <button type="button" data-reject-save class="danger-solid-btn text-xs font-bold">Simpan Penolakan</button>
                  </div>
                </div>
              </div>`
            : ''
        }
      </div>
    `;
  }

  if (tab === 'kategori') {
    return `
      <div class="grid-master-split" data-embedded-tab="kategori">
        <form id="kat-form" novalidate class="app-card flex-col gap-4 p-6">
          <div>
            <h3 class="font-display text-base font-bold text-ink">
              ${adminSubState.katEditId ? 'Ubah Kategori' : 'Tambah Kategori Barang'}
            </h3>
            <p class="mt-1 text-xs text-ink">
              Tabel <code class="font-mono-id">kategori_barang</code> (PK <code class="font-mono-id">id_kategori</code>).
            </p>
          </div>
          <div>
            <label for="kat-nama-input" class="mb-2 block text-xs font-bold text-ink">Nama Kategori *</label>
            <input
              id="kat-nama-input"
              type="text"
              value="${escHtml(adminSubState.katNama)}"
              placeholder="Misal: Alat Ukur Lab"
              class="field-input text-sm"
            />
            <div data-kat-err="nama" class="mt-1"></div>
          </div>
          <div>
            <span class="mb-2 block text-xs font-bold text-ink">Ikon Kategori</span>
            <div class="flex flex-wrap gap-2">
              ${CLAY_KEYS.map(
                (ck) => `
                <button
                  type="button"
                  data-kat-clay="${ck.value}"
                  class="clay-picker-btn ${adminSubState.katClay === ck.value ? 'is-active' : ''}"
                >
                  ${renderClayBadge(ck.value, 18)}
                  <span>${ck.label}</span>
                </button>
              `
              ).join('')}
            </div>
          </div>
          <div class="flex gap-2">
            <button type="submit" data-kat-submit ${adminSubState.katSaving ? 'disabled' : ''} class="primary-btn flex-1 text-xs font-bold">
              ${adminSubState.katSaving ? 'Menyimpan…' : adminSubState.katEditId ? 'Simpan Kategori' : 'Tambah Kategori'}
            </button>
            ${
              adminSubState.katEditId
                ? `<button type="button" data-kat-cancel class="secondary-btn px-4 text-xs font-semibold">Batal</button>`
                : ''
            }
          </div>
        </form>

        <div class="app-card overflow-hidden">
          <div class="border-b px-6 py-4">
            <h3 class="font-display text-sm font-bold text-ink">Daftar Master Kategori</h3>
            <p class="text-xs text-ink">
              Penghapusan otomatis ditolak jika kategori masih dipakai transaksi laporan.
            </p>
          </div>
          <div class="data-table-wrap">
            <table class="data-table data-table--hover">
              <thead>
                <tr>
                  <th class="th-pad-lg">ID</th>
                  <th class="th-pad-lg">Kategori</th>
                  <th class="th-pad-lg">Dipakai Laporan</th>
                  <th class="th-pad-lg text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                ${kategori
                  .map((k) => {
                    const used = reports.filter((l) => Number(l.id_kategori) === Number(k.id_kategori)).length;
                    return `
                      <tr>
                        <td class="font-mono-id td-pad-lg font-bold text-ink">#${k.id_kategori}</td>
                        <td class="td-pad-lg">
                          <div class="flex items-center gap-2 font-semibold text-ink">
                            ${renderClayBadge(k.clay_key, 22)}
                            <span>${escHtml(k.nama_kategori)}</span>
                          </div>
                        </td>
                        <td class="td-pad-lg">
                          <span class="font-mono-id rounded-lg border-all bg-hairline px-3 font-semibold text-ink" style="padding-top:4px;padding-bottom:4px;">
                            ${used} transaksi
                          </span>
                        </td>
                        <td class="td-pad-lg text-right">
                          <div class="inline-flex gap-2">
                            <button type="button" data-kat-edit="${k.id_kategori}" class="action-sq-btn" aria-label="Edit kategori ${escHtml(k.nama_kategori)}">
                              ${icons.edit3('icon-16')}
                            </button>
                            <button
                              type="button"
                              data-kat-delete="${k.id_kategori}"
                              class="action-sq-btn action-sq-btn--danger"
                              title="${used > 0 ? 'Masih dipakai transaksi (klik untuk uji penolakan FK)' : 'Hapus kategori'}"
                              aria-label="Hapus kategori ${escHtml(k.nama_kategori)}"
                            >
                              ${icons.trash2('icon-16')}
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
        </div>
      </div>
    `;
  }

  if (tab === 'pelapor') {
    return `
      <div class="grid-master-split" data-embedded-tab="pelapor">
        <form id="pel-form" novalidate class="app-card flex-col gap-4 p-6">
          <div>
            <h3 class="font-display text-base font-bold text-ink">
              ${adminSubState.pelEditId ? 'Ubah Data Pelapor' : 'Tambah Data Pelapor'}
            </h3>
            <p class="mt-1 text-xs text-ink">
              Tabel <code class="font-mono-id">pelapor</code> (PK <code class="font-mono-id">id_pelapor</code>).
            </p>
          </div>
          <div>
            <label for="pel-nama-input" class="mb-2 block text-xs font-bold text-ink">Nama Lengkap *</label>
            <input id="pel-nama-input" type="text" value="${escHtml(adminSubState.pelNama)}" placeholder="Nama lengkap pelapor" class="field-input text-sm" />
            <div data-pel-err="nama" class="mt-1"></div>
          </div>
          <div>
            <label for="pel-nim-input" class="mb-2 block text-xs font-bold text-ink">NIM *</label>
            <input id="pel-nim-input" type="text" value="${escHtml(adminSubState.pelNim)}" placeholder="Contoh: 33126057" class="font-mono-id field-input text-sm" />
            <div data-pel-err="nim" class="mt-1"></div>
          </div>
          <div>
            <label for="pel-kontak-input" class="mb-2 block text-xs font-bold text-ink">Kontak (08xx / Email) *</label>
            <input id="pel-kontak-input" type="text" value="${escHtml(adminSubState.pelKontak)}" placeholder="0812xxxxxxxx / email@polibatam.ac.id" class="field-input text-sm" />
            <div data-pel-err="kontak" class="mt-1"></div>
          </div>
          <div class="flex gap-2">
            <button type="submit" data-pel-submit ${adminSubState.pelSaving ? 'disabled' : ''} class="primary-btn flex-1 text-xs font-bold">
              ${adminSubState.pelSaving ? 'Menyimpan…' : adminSubState.pelEditId ? 'Simpan Pelapor' : 'Tambah Pelapor'}
            </button>
            ${
              adminSubState.pelEditId
                ? `<button type="button" data-pel-cancel class="secondary-btn px-4 text-xs font-semibold">Batal</button>`
                : ''
            }
          </div>
        </form>

        <div class="app-card overflow-hidden">
          <div class="flex flex-col justify-between gap-3 border-b px-6 py-4 sm-row sm-items-center">
            <div>
              <h3 class="font-display text-sm font-bold text-ink">Daftar Pelapor Terdaftar</h3>
              <p class="text-xs text-ink">Pelapor dengan transaksi laporan aktif tidak dapat dihapus.</p>
            </div>
            <input
              id="pel-search-input"
              type="text"
              value="${escHtml(adminSubState.pelSearch)}"
              placeholder="Cari nama atau NIM..."
              class="field-input text-xs"
              style="width:auto;"
            />
          </div>
          <div class="data-table-wrap">
            <table class="data-table data-table--hover">
              <thead>
                <tr>
                  <th class="th-pad-lg">Nama</th>
                  <th class="th-pad-lg">NIM</th>
                  <th class="th-pad-lg">Kontak</th>
                  <th class="th-pad-lg">Laporan</th>
                  <th class="th-pad-lg text-right">Aksi</th>
                </tr>
              </thead>
              <tbody data-pel-tbody>
                ${renderPelaporRows(pelapor, reports)}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  // tab === 'rekap'
  const rekap = computeRekapLocal(reports, kategori, adminSubState.fromDate, adminSubState.toDate);
  return `
    <div class="flex-col gap-6" data-embedded-tab="rekap">
      <div class="app-card flex flex-col justify-between gap-4 p-6 sm-row sm-items-end">
        <div class="flex flex-wrap items-end gap-3">
          <div>
            <label for="rekap-from" class="mb-2 block text-xs font-bold text-ink">Dari Tanggal</label>
            <input id="rekap-from" type="date" value="${escHtml(adminSubState.fromDate)}" class="font-mono-id field-input text-xs" style="width:auto;" />
          </div>
          <div>
            <label for="rekap-to" class="mb-2 block text-xs font-bold text-ink">Sampai Tanggal</label>
            <input id="rekap-to" type="date" value="${escHtml(adminSubState.toDate)}" class="font-mono-id field-input text-xs" style="width:auto;" />
          </div>
          ${
            adminSubState.fromDate || adminSubState.toDate
              ? `<button type="button" data-rekap-reset class="secondary-btn px-3 text-xs font-semibold">Reset Periode</button>`
              : ''
          }
        </div>
        <div class="no-print flex flex-wrap gap-2">
          <button type="button" data-rekap-csv class="secondary-btn px-4 text-xs font-bold">
            ${icons.fileDown('icon-16')}
            <span>Unduh CSV (Excel)</span>
          </button>
          <button type="button" data-rekap-pdf class="primary-btn px-4 text-xs font-bold">
            ${icons.printer('icon-16')}
            <span>Cetak Rekap PDF</span>
          </button>
        </div>
      </div>

      <div class="app-card overflow-hidden">
        <div class="flex flex-wrap items-center justify-between gap-2 border-b px-6 py-4">
          <div>
            <h3 class="font-display text-sm font-bold text-ink">Ringkasan Otomatis Database (Hilang / Ditemukan &amp; Penyelesaian)</h3>
            <p class="text-xs text-muted">
              Periode: ${adminSubState.fromDate || 'Awal'} s.d. ${adminSubState.toDate || 'Hari ini'} · Rasio penyelesaian <strong class="font-mono-id text-ink">${rekap.resolutionRate}%</strong>
            </p>
          </div>
          <span class="badge-status badge-green font-mono-id">Total: ${rekap.total} laporan</span>
        </div>
        <div class="data-table-wrap">
          <table class="data-table data-table--sm">
            <thead>
              <tr>
                <th class="th-pad">Barang Hilang</th>
                <th class="th-pad">Barang Ditemukan</th>
                <th class="th-pad">Aktif</th>
                <th class="th-pad">Cocok/Ditemukan</th>
                <th class="th-pad">Dikembalikan</th>
                <th class="th-pad">Ditutup</th>
                <th class="th-pad">Menunggu Verifikasi</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td class="td-pad font-mono-id font-bold text-rose">${rekap.hilang}</td>
                <td class="td-pad font-mono-id font-bold text-emerald">${rekap.ditemukan}</td>
                <td class="td-pad font-mono-id font-bold text-ink">${rekap.aktif}</td>
                <td class="td-pad font-mono-id font-bold text-amber">${rekap.cocok}</td>
                <td class="td-pad font-mono-id font-bold text-emerald">${rekap.dikembalikan}</td>
                <td class="td-pad font-mono-id font-bold text-muted">${rekap.ditutup}</td>
                <td class="td-pad font-mono-id font-bold text-amber">${rekap.menungguVerifikasi}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div class="grid-2-lg">
        <div class="app-card p-6">
          <h3 class="font-display text-sm font-bold text-ink">
            Rekap per Kategori (JOIN <code class="font-mono-id">kategori_barang</code>)
          </h3>
          <div class="mt-4 flex-col gap-3">
            ${rekap.byKategori
              .map((row) => {
                const pct = rekap.total ? Math.round((row.count / rekap.total) * 100) : 0;
                return `
                  <div>
                    <div class="flex justify-between text-xs font-semibold">
                      <span class="text-ink">${escHtml(row.nama_kategori)}</span>
                      <span class="font-mono-id text-ink">${row.count} (${pct}%)</span>
                    </div>
                    <div class="progress-track">
                      <div class="progress-fill" style="width:${pct}%;"></div>
                    </div>
                  </div>
                `;
              })
              .join('')}
          </div>
        </div>

        <div class="app-card p-6">
          <h3 class="font-display text-sm font-bold text-ink">Rekap per Gedung Polibatam</h3>
          <div class="mt-4 flex-col gap-3">
            ${rekap.byGedung
              .map((row) => {
                const pct = rekap.total ? Math.round((row.count / rekap.total) * 100) : 0;
                return `
                  <div>
                    <div class="flex justify-between text-xs font-semibold">
                      <span class="text-ink">${escHtml(row.gedung)}</span>
                      <span class="font-mono-id text-emerald">${row.count} (${pct}%)</span>
                    </div>
                    <div class="progress-track">
                      <div class="progress-fill" style="width:${pct}%;"></div>
                    </div>
                  </div>
                `;
              })
              .join('')}
          </div>
        </div>
      </div>
    </div>
  `;
}

export function bindEmbeddedAdminTab(tab, container, state, handlers, rerenderEmbedded) {
  const root = container.querySelector(`[data-embedded-tab="${tab}"]`);
  if (!root) return;

  if (tab === 'moderasi') {
    const searchInput = root.querySelector('#mod-search-input');
    const statusSelect = root.querySelector('#mod-status-select');
    const tableWrap = root.querySelector('[data-mod-table-wrap]');

    const bindModTableActions = () => {
      if (!tableWrap) return;
      tableWrap.querySelectorAll('[data-mod-inspect]').forEach((btn) => {
        btn.addEventListener('click', () => handlers.onInspectReport(Number(btn.getAttribute('data-mod-inspect'))));
      });
      tableWrap.querySelectorAll('[data-mod-valid]').forEach((btn) => {
        btn.addEventListener('click', () => {
          handlers.onUpdateVerifikasi(Number(btn.getAttribute('data-mod-valid')), 'Valid', '');
        });
      });
      tableWrap.querySelectorAll('[data-mod-reject]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = Number(btn.getAttribute('data-mod-reject'));
          const r = state.allReports.find((item) => item.id_laporan === id);
          if (r) {
            adminSubState.rejectTarget = r;
            adminSubState.rejectReason = r.catatan_admin || '';
            rerenderEmbedded();
          }
        });
      });
      tableWrap.querySelectorAll('[data-mod-status-select]').forEach((sel) => {
        sel.addEventListener('change', (e) => {
          handlers.onUpdateStatus(Number(sel.getAttribute('data-mod-status-select')), e.target.value);
        });
      });
      tableWrap.querySelectorAll('[data-mod-edit]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const r = state.allReports.find((item) => item.id_laporan === Number(btn.getAttribute('data-mod-edit')));
          if (r) handlers.onEditReport(r);
        });
      });
      tableWrap.querySelectorAll('[data-mod-delete]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const r = state.allReports.find((item) => item.id_laporan === Number(btn.getAttribute('data-mod-delete')));
          if (r) handlers.onRequestDeleteReport(r);
        });
      });
      const resetModBtn = tableWrap.querySelector('[data-mod-reset-filter]');
      if (resetModBtn) {
        resetModBtn.addEventListener('click', () => {
          adminSubState.modQuery = '';
          adminSubState.modStatus = '';
          rerenderEmbedded();
        });
      }
    };

    bindModTableActions();

    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        adminSubState.modQuery = e.target.value;
        if (tableWrap) {
          tableWrap.innerHTML = renderModerasiRows(getFilteredModReports(state.allReports));
          bindModTableActions();
        }
      });
    }
    if (statusSelect) {
      statusSelect.addEventListener('change', (e) => {
        adminSubState.modStatus = e.target.value;
        if (tableWrap) {
          tableWrap.innerHTML = renderModerasiRows(getFilteredModReports(state.allReports));
          bindModTableActions();
        }
      });
    }

    const newBtn = root.querySelector('[data-mod-new]');
    if (newBtn) newBtn.addEventListener('click', () => handlers.onOpenNewReport());

    const resetSeedBtn = root.querySelector('[data-admin-reset-seed]');
    if (resetSeedBtn) resetSeedBtn.addEventListener('click', () => handlers.onResetDemoData());

    const rejectReasonTa = root.querySelector('#mod-reject-reason');
    if (rejectReasonTa) {
      rejectReasonTa.addEventListener('input', (e) => {
        adminSubState.rejectReason = e.target.value;
      });
    }
    const rejectCancel = root.querySelector('[data-reject-cancel]');
    if (rejectCancel) {
      rejectCancel.addEventListener('click', () => {
        adminSubState.rejectTarget = null;
        rerenderEmbedded();
      });
    }
    const rejectSave = root.querySelector('[data-reject-save]');
    if (rejectSave) {
      rejectSave.addEventListener('click', async () => {
        const target = adminSubState.rejectTarget;
        if (!target) return;
        const ok = await handlers.onUpdateVerifikasi(target.id_laporan, 'Tidak Valid', adminSubState.rejectReason);
        if (ok) {
          adminSubState.rejectTarget = null;
          adminSubState.rejectReason = '';
          rerenderEmbedded();
        }
      });
    }
    return;
  }

  if (tab === 'kategori') {
    const namaInput = root.querySelector('#kat-nama-input');
    const errSlot = root.querySelector('[data-kat-err="nama"]');
    const validateKatNama = () => {
      const clean = adminSubState.katNama.trim();
      const msg = clean.length < 2 ? 'Nama kategori wajib diisi (minimal 2 karakter).' : '';
      if (namaInput) {
        if (msg) namaInput.setAttribute('aria-invalid', 'true');
        else namaInput.removeAttribute('aria-invalid');
      }
      if (errSlot) {
        errSlot.innerHTML = msg
          ? `<p class="field-error">${icons.alertCircle('icon-14')}<span>${escHtml(msg)}</span></p>`
          : '';
      }
      return !msg;
    };

    if (namaInput) {
      namaInput.addEventListener('input', (e) => {
        adminSubState.katNama = e.target.value;
        if (namaInput.getAttribute('aria-invalid') === 'true') validateKatNama();
      });
      namaInput.addEventListener('blur', () => validateKatNama());
    }

    root.querySelectorAll('[data-kat-clay]').forEach((btn) => {
      btn.addEventListener('click', () => {
        adminSubState.katClay = btn.getAttribute('data-kat-clay');
        root.querySelectorAll('[data-kat-clay]').forEach((b) => {
          b.classList.toggle('is-active', b.getAttribute('data-kat-clay') === adminSubState.katClay);
        });
      });
    });

    const cancelBtn = root.querySelector('[data-kat-cancel]');
    if (cancelBtn) {
      cancelBtn.addEventListener('click', () => {
        adminSubState.katEditId = null;
        adminSubState.katNama = '';
        adminSubState.katClay = 'other';
        rerenderEmbedded();
      });
    }

    const form = root.querySelector('#kat-form');
    if (form) {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (adminSubState.katSaving) return;
        if (!validateKatNama()) {
          namaInput?.focus();
          return;
        }
        const cleanNama = adminSubState.katNama.trim();
        adminSubState.katSaving = true;
        const btn = root.querySelector('[data-kat-submit]');
        if (btn) {
          btn.disabled = true;
          btn.textContent = 'Menyimpan…';
        }
        const ok = adminSubState.katEditId
          ? await handlers.onUpdateKategori(adminSubState.katEditId, cleanNama, adminSubState.katClay)
          : await handlers.onAddKategori(cleanNama, adminSubState.katClay);
        adminSubState.katSaving = false;
        if (ok) {
          adminSubState.katEditId = null;
          adminSubState.katNama = '';
          adminSubState.katClay = 'other';
        } else if (btn) {
          btn.disabled = false;
          btn.textContent = adminSubState.katEditId ? 'Simpan Kategori' : 'Tambah Kategori';
        }
      });
    }

    root.querySelectorAll('[data-kat-edit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const k = state.kategori.find((item) => item.id_kategori === Number(btn.getAttribute('data-kat-edit')));
        if (k) {
          adminSubState.katEditId = k.id_kategori;
          adminSubState.katNama = k.nama_kategori;
          adminSubState.katClay = k.clay_key;
          rerenderEmbedded();
        }
      });
    });

    root.querySelectorAll('[data-kat-delete]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const k = state.kategori.find((item) => item.id_kategori === Number(btn.getAttribute('data-kat-delete')));
        if (k) handlers.onRequestDeleteKategori(k);
      });
    });
    return;
  }

  if (tab === 'pelapor') {
    const namaInput = root.querySelector('#pel-nama-input');
    const nimInput = root.querySelector('#pel-nim-input');
    const kontakInput = root.querySelector('#pel-kontak-input');

    const setPelErr = (key, inp, msg) => {
      const slot = root.querySelector(`[data-pel-err="${key}"]`);
      if (inp) {
        if (msg) inp.setAttribute('aria-invalid', 'true');
        else inp.removeAttribute('aria-invalid');
      }
      if (slot) {
        slot.innerHTML = msg
          ? `<p class="field-error">${icons.alertCircle('icon-14')}<span>${escHtml(msg)}</span></p>`
          : '';
      }
      return !msg;
    };

    const validatePelField = (key) => {
      if (key === 'nama') {
        return setPelErr('nama', namaInput, adminSubState.pelNama.trim().length < 2 ? 'Nama pelapor wajib diisi (minimal 2 karakter).' : '');
      }
      if (key === 'nim') {
        const nim = adminSubState.pelNim.trim();
        const msg = !nim
          ? 'NIM pelapor wajib diisi.'
          : !/^[A-Za-z0-9.-]{3,30}$/.test(nim)
            ? 'Format NIM tidak valid (3–30 karakter).'
            : '';
        return setPelErr('nim', nimInput, msg);
      }
      if (key === 'kontak') {
        const kontak = adminSubState.pelKontak.trim();
        const msg = !kontak
          ? 'Kontak pelapor wajib diisi.'
          : !isValidKontak(kontak)
            ? 'Gunakan nomor HP Indonesia (08xx / 628xx, 10–14 digit) atau email valid.'
            : '';
        return setPelErr('kontak', kontakInput, msg);
      }
      return true;
    };

    if (namaInput) {
      namaInput.addEventListener('input', (e) => {
        adminSubState.pelNama = e.target.value;
        if (namaInput.getAttribute('aria-invalid') === 'true') validatePelField('nama');
      });
      namaInput.addEventListener('blur', () => validatePelField('nama'));
    }
    if (nimInput) {
      nimInput.addEventListener('input', (e) => {
        adminSubState.pelNim = e.target.value;
        if (nimInput.getAttribute('aria-invalid') === 'true') validatePelField('nim');
      });
      nimInput.addEventListener('blur', () => validatePelField('nim'));
    }
    if (kontakInput) {
      kontakInput.addEventListener('input', (e) => {
        adminSubState.pelKontak = e.target.value;
        if (kontakInput.getAttribute('aria-invalid') === 'true') validatePelField('kontak');
      });
      kontakInput.addEventListener('blur', () => validatePelField('kontak'));
    }

    const cancelBtn = root.querySelector('[data-pel-cancel]');
    if (cancelBtn) {
      cancelBtn.addEventListener('click', () => {
        adminSubState.pelEditId = null;
        adminSubState.pelNama = '';
        adminSubState.pelNim = '';
        adminSubState.pelKontak = '';
        rerenderEmbedded();
      });
    }

    const form = root.querySelector('#pel-form');
    if (form) {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (adminSubState.pelSaving) return;
        const okNama = validatePelField('nama');
        const okNim = validatePelField('nim');
        const okKontak = validatePelField('kontak');
        if (!okNama) return namaInput?.focus();
        if (!okNim) return nimInput?.focus();
        if (!okKontak) return kontakInput?.focus();

        const payload = {
          nama: adminSubState.pelNama.trim(),
          nim: adminSubState.pelNim.trim(),
          kontak: adminSubState.pelKontak.trim(),
        };
        adminSubState.pelSaving = true;
        const btn = root.querySelector('[data-pel-submit]');
        if (btn) {
          btn.disabled = true;
          btn.textContent = 'Menyimpan…';
        }
        const ok = adminSubState.pelEditId
          ? await handlers.onUpdatePelapor(adminSubState.pelEditId, payload)
          : await handlers.onAddPelapor(payload);
        adminSubState.pelSaving = false;
        if (ok) {
          adminSubState.pelEditId = null;
          adminSubState.pelNama = '';
          adminSubState.pelNim = '';
          adminSubState.pelKontak = '';
        } else if (btn) {
          btn.disabled = false;
          btn.textContent = adminSubState.pelEditId ? 'Simpan Pelapor' : 'Tambah Pelapor';
        }
      });
    }

    const tbody = root.querySelector('[data-pel-tbody]');
    const bindPelRowButtons = () => {
      if (!tbody) return;
      tbody.querySelectorAll('[data-pel-edit]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const p = state.pelapor.find((item) => item.id_pelapor === Number(btn.getAttribute('data-pel-edit')));
          if (p) {
            adminSubState.pelEditId = p.id_pelapor;
            adminSubState.pelNama = p.nama;
            adminSubState.pelNim = p.nim;
            adminSubState.pelKontak = p.kontak;
            rerenderEmbedded();
          }
        });
      });
      tbody.querySelectorAll('[data-pel-delete]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const p = state.pelapor.find((item) => item.id_pelapor === Number(btn.getAttribute('data-pel-delete')));
          if (p) handlers.onRequestDeletePelapor(p);
        });
      });
      const resetPelBtn = tbody.querySelector('[data-pel-reset-filter]');
      if (resetPelBtn) {
        resetPelBtn.addEventListener('click', () => {
          adminSubState.pelSearch = '';
          rerenderEmbedded();
        });
      }
    };
    bindPelRowButtons();

    const pelSearchInput = root.querySelector('#pel-search-input');
    if (pelSearchInput) {
      pelSearchInput.addEventListener('input', (e) => {
        adminSubState.pelSearch = e.target.value;
        if (tbody) {
          tbody.innerHTML = renderPelaporRows(state.pelapor, state.allReports);
          bindPelRowButtons();
        }
      });
    }
    return;
  }

  // tab === 'rekap'
  const fromEl = root.querySelector('#rekap-from');
  const toEl = root.querySelector('#rekap-to');
  if (fromEl) {
    fromEl.addEventListener('change', (e) => {
      adminSubState.fromDate = e.target.value;
      rerenderEmbedded();
    });
  }
  if (toEl) {
    toEl.addEventListener('change', (e) => {
      adminSubState.toDate = e.target.value;
      rerenderEmbedded();
    });
  }
  const resetBtn = root.querySelector('[data-rekap-reset]');
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      adminSubState.fromDate = '';
      adminSubState.toDate = '';
      rerenderEmbedded();
    });
  }
  const csvBtn = root.querySelector('[data-rekap-csv]');
  if (csvBtn) {
    csvBtn.addEventListener('click', () => {
      const filteredReports = state.allReports.filter(
        (l) =>
          (!adminSubState.fromDate || l.tanggal >= adminSubState.fromDate) &&
          (!adminSubState.toDate || l.tanggal <= adminSubState.toDate)
      );
      if (filteredReports.length === 0) {
        handlers.onNotify?.('Tidak ada data laporan pada rentang tanggal yang dipilih.', 'info');
        return;
      }
      exportReportsCSV(filteredReports);
      handlers.onNotify?.(`Rekap CSV (${filteredReports.length} laporan) berhasil diunduh.`, 'ok');
    });
  }

  const pdfBtn = root.querySelector('[data-rekap-pdf]');
  if (pdfBtn) {
    pdfBtn.addEventListener('click', () => {
      const filteredReports = state.allReports.filter(
        (l) =>
          (!adminSubState.fromDate || l.tanggal >= adminSubState.fromDate) &&
          (!adminSubState.toDate || l.tanggal <= adminSubState.toDate)
      );
      const rekap = computeRekapLocal(
        state.allReports,
        state.kategori,
        adminSubState.fromDate,
        adminSubState.toDate
      );
      if (
        !printRekap(rekap, filteredReports, {
          fromDate: adminSubState.fromDate,
          toDate: adminSubState.toDate,
        })
      ) {
        handlers.onNotify('Pop-up diblokir browser. Izinkan pop-up untuk mencetak PDF.', 'err');
      }
    });
  }
}
