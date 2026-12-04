// Minimalist Admin Dashboard (Pos Keamanan) — 4 Calm Operational Tabs
// Preserves 100% of backend API integrations, PRO-13 CRUD & FK guards, PDF/CSV exports, and theme tokens.

import { icons, renderClayBadge } from '../icons.js';
import { escHtml, printHandover, printRekap } from '../printDocs.js';
import { IMG_FALLBACK_ATTR, resolveMediaUrl } from '../api.js';
import {
  STATUS_OPTIONS,
  computeRekapLocal,
  formatRelativeTimeID,
  formatTanggalID,
  isValidKontak,
} from '../state.js';
import {
  renderCaseStatusBadge,
  renderEmptyMagnifierSvg,
  renderScoreBadge,
  renderTipeBadge,
} from '../ui.js';
import { exportReportsCSV } from './studentDashboard.js';

const TABS = [
  {
    key: 'verifikasi',
    label: 'Verifikasi Klaim',
    subtitle: 'Periksa jawaban bukti, centang kelengkapan fisik, lalu setujui penyerahan barang.',
  },
  {
    key: 'laporan',
    label: 'Kelola Laporan',
    subtitle: 'Cari, perbarui status 4 tahap PRO-13, cetak Berita Acara, atau hapus laporan kampus.',
  },
  {
    key: 'master',
    label: 'Data Master',
    subtitle: 'Kelola daftar kategori barang dan identitas pelapor dengan proteksi relasi database.',
  },
  {
    key: 'rekap',
    label: 'Rekap & Cetak',
    subtitle: 'Filter laporan berdasarkan tanggal untuk ringkasan operasional serta ekspor PDF dan CSV.',
  },
];

const CHECKS = [
  { key: 'ktm', label: 'KTM Sesuai' },
  { key: 'foto', label: 'Bukti Foto' },
  { key: 'waktu', label: 'Waktu & Lokasi' },
  { key: 'saksi', label: 'Saksi / Catatan' },
];

const CLAY_KEYS = [
  { value: 'electronics', label: 'Elektronik' },
  { value: 'idcard', label: 'Kartu / Dokumen' },
  { value: 'wallet', label: 'Dompet' },
  { value: 'keys', label: 'Kunci' },
  { value: 'tumbler', label: 'Tumbler' },
  { value: 'backpack', label: 'Tas' },
  { value: 'other', label: 'Lainnya' },
];

const EMPTY_CEK = { ktm: false, foto: false, waktu: false, saksi: false };

const adminLocal = {
  // Tab 1: Verifikasi Klaim
  note: '',
  deciding: false,
  lastApproved: null, // { report, claim }

  // Tab 2: Kelola Laporan
  repQuery: '',
  repTipe: '',
  repStatus: '',

  // Tab 3: Data Master
  masterSub: 'kategori', // 'kategori' | 'pelapor'
  katFormOpen: false,
  katEditId: null,
  katNama: '',
  katClay: 'other',
  katSaving: false,
  pelFormOpen: false,
  pelEditId: null,
  pelNama: '',
  pelNim: '',
  pelKontak: '',
  pelSearch: '',
  pelSaving: false,

  // Tab 4: Rekap & Cetak
  draftFrom: '',
  draftTo: '',
  appliedFrom: '',
  appliedTo: '',
};

function normalizeAdminTab(raw) {
  if (raw === 'verifikasi' || raw === 'antrean') return 'verifikasi';
  if (raw === 'laporan' || raw === 'log' || raw === 'arsip') return 'laporan';
  if (raw === 'master' || raw === 'kategori' || raw === 'pelapor') {
    if (raw === 'pelapor') adminLocal.masterSub = 'pelapor';
    if (raw === 'kategori') adminLocal.masterSub = 'kategori';
    return 'master';
  }
  if (raw === 'rekap' || raw === 'statistik') return 'rekap';
  return 'verifikasi';
}

function waLink(claim, report) {
  const message = `Halo ${claim.nama}, ini Pos Keamanan FindIt Polibatam terkait klaim ${claim.kode} untuk "${report.nama_barang}" (#${report.kode_laporan}).`;
  const contact = (claim.kontak || '').trim();
  if (/@/.test(contact)) {
    return `mailto:${contact}?subject=${encodeURIComponent(`Klaim ${claim.kode}`)}&body=${encodeURIComponent(message)}`;
  }
  const digits = contact.replace(/\D/g, '');
  const phone = digits.startsWith('0') ? `62${digits.slice(1)}` : digits;
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}

function setFieldError(inputEl, errEl, message) {
  if (!inputEl || !errEl) return;
  if (message) {
    inputEl.setAttribute('aria-invalid', 'true');
    errEl.textContent = message;
    errEl.classList.remove('hidden');
  } else {
    inputEl.removeAttribute('aria-invalid');
    errEl.textContent = '';
    errEl.classList.add('hidden');
  }
}

/* ==================== TAB 1: VERIFIKASI KLAIM ==================== */
function renderVerifikasiTab(state, pending, byId) {
  let selectedId = state.selectedClaimId;
  if (!pending.some((c) => c.id_klaim === selectedId)) {
    selectedId = pending[0]?.id_klaim ?? null;
    state.selectedClaimId = selectedId;
  }

  const selected = pending.find((c) => c.id_klaim === selectedId) || null;
  const selectedReport = selected ? byId.get(selected.id_laporan) : null;
  const cek = { ...EMPTY_CEK, ...(selected?.cek || {}) };
  const checkedCount = Object.values(cek).filter(Boolean).length;
  const canApprove = Boolean(cek.ktm && checkedCount >= 3);

  const approvedBanner = adminLocal.lastApproved
    ? `
      <div class="admin-approved-banner" role="status">
        <div class="admin-approved-banner__info">
          <span class="admin-approved-banner__icon">${icons.checkCircle2('icon-18')}</span>
          <div class="min-w-0">
            <p class="text-sm font-semibold text-ink">
              Serah terima <span class="font-mono-id">#${escHtml(adminLocal.lastApproved.report.kode_laporan)}</span> berhasil dicatat
            </p>
            <p class="meta-mono truncate">
              ${escHtml(adminLocal.lastApproved.report.nama_barang)} · Penerima: ${escHtml(adminLocal.lastApproved.claim.nama)} (${escHtml(adminLocal.lastApproved.claim.nim)})
            </p>
          </div>
        </div>
        <div class="admin-approved-banner__actions">
          <button type="button" data-admin-print-last class="primary-btn admin-btn-sm">
            ${icons.printer('icon-14')}
            <span>Cetak Berita Acara</span>
          </button>
          <button type="button" data-admin-dismiss-last class="admin-icon-btn" aria-label="Tutup notifikasi" title="Tutup">
            ${icons.x('icon-14')}
          </button>
        </div>
      </div>
    `
    : '';

  if (pending.length === 0) {
    return `
      ${approvedBanner}
      <section class="admin-panel-card admin-calm-empty" aria-label="Antrean verifikasi kosong">
        <div class="admin-calm-empty__icon">${icons.checkCircle2('icon-24')}</div>
        <h2 class="admin-calm-empty__title">Semua antrean klaim sudah diverifikasi.</h2>
        <p class="admin-calm-empty__desc">
          Tidak ada pengajuan klaim mahasiswa yang menunggu pemeriksaan saat ini.
        </p>
        <button type="button" data-admin-tab-jump="laporan" class="secondary-btn admin-btn-sm mt-4">
          Lihat Kelola Laporan
        </button>
      </section>
    `;
  }

  return `
    ${approvedBanner}
    <div class="admin-verify-grid">
      <aside class="admin-queue-card" aria-label="Antrean klaim menunggu">
        <div class="admin-queue-card__head">
          <span class="admin-micro-label">Antrean Menunggu</span>
          <span class="font-mono-id text-xs font-semibold text-ink">${pending.length}</span>
        </div>
        <ul class="admin-queue-list">
          ${pending
            .map((c) => {
              const r = byId.get(c.id_laporan);
              const active = c.id_klaim === selectedId;
              return `
                <li>
                  <button
                    type="button"
                    data-select-claim="${c.id_klaim}"
                    ${active ? 'aria-current="true"' : ''}
                    class="admin-queue-item ${active ? 'is-active' : ''}"
                  >
                    <div class="admin-queue-item__top">
                      <span class="admin-queue-item__title">${escHtml(r.nama_barang)}</span>
                      ${renderScoreBadge(c.skor)}
                    </div>
                    <p class="admin-queue-item__sub">
                      ${escHtml(c.nama)} · <span class="font-mono-id">${escHtml(c.nim)}</span>
                    </p>
                  </button>
                </li>
              `;
            })
            .join('')}
        </ul>
      </aside>

      <section class="admin-review-card" aria-label="Panel tinjauan klaim">
        ${
          selected && selectedReport
            ? `
              <div class="admin-review-head">
                <button
                  type="button"
                  data-admin-inspect="${selectedReport.id_laporan}"
                  class="admin-review-thumb-btn"
                  title="Buka detail laporan lengkap"
                >
                  <img
                    src="${escHtml(resolveMediaUrl(selectedReport.foto))}"
                    alt="${escHtml(selectedReport.nama_barang)}"
                    ${IMG_FALLBACK_ATTR}
                    class="admin-review-thumb"
                  />
                </button>
                <div class="admin-review-meta">
                  <div class="admin-review-meta__row">
                    <h2 class="admin-review-title">${escHtml(selectedReport.nama_barang)}</h2>
                    <span class="font-mono-id admin-code-tag">#${escHtml(selectedReport.kode_laporan)}</span>
                  </div>
                  <p class="admin-review-claimant">
                    <strong>${escHtml(selected.nama)}</strong> ·
                    <span class="font-mono-id">NIM ${escHtml(selected.nim)}</span> ·
                    <span>${escHtml(formatRelativeTimeID(selected.diajukan))}</span>
                  </p>
                  <p class="meta-mono">
                    Lokasi temuan: ${escHtml(selectedReport.lokasi)} · ${escHtml(formatTanggalID(selectedReport.tanggal))}
                  </p>
                </div>
                <div class="admin-review-head__actions">
                  ${renderScoreBadge(selected.skor)}
                  <a
                    href="${escHtml(waLink(selected, selectedReport))}"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="admin-icon-btn"
                    title="Hubungi ${escHtml(selected.nama)} via WhatsApp"
                    aria-label="Hubungi pengklaim via WhatsApp"
                  >
                    ${icons.messageCircle('icon-16')}
                  </a>
                  <button
                    type="button"
                    data-admin-inspect="${selectedReport.id_laporan}"
                    class="admin-icon-btn"
                    title="Lihat detail barang"
                    aria-label="Lihat detail barang"
                  >
                    ${icons.eye('icon-16')}
                  </button>
                </div>
              </div>

              <div class="admin-answer-box">
                <div class="admin-answer-box__head">
                  <span class="admin-micro-label">Jawaban Verifikasi &amp; Bukti Pengklaim</span>
                  <span class="font-mono-id text-xs text-muted">${escHtml(selected.kode)}</span>
                </div>

                ${
                  (selected.jawaban || []).length > 0
                    ? `<ol class="admin-qa-list">
                        ${selected.jawaban
                          .map(
                            (a, i) => `
                            <li class="admin-qa-item">
                              <span class="admin-qa-q">${i + 1}. ${escHtml(a.pertanyaan)}</span>
                              <span class="admin-qa-a">${escHtml(a.jawaban)}</span>
                            </li>
                          `
                          )
                          .join('')}
                      </ol>`
                    : `<p class="text-sm text-muted">Tidak ada rincian jawaban verifikasi.</p>`
                }

                <div class="admin-proof-strip">
                  ${
                    selected.lampiran_url
                      ? `<a href="${escHtml(resolveMediaUrl(selected.lampiran_url))}" target="_blank" rel="noopener noreferrer" class="admin-proof-media">
                          <img
                            src="${escHtml(resolveMediaUrl(selected.lampiran_url))}"
                            alt="Lampiran bukti ${escHtml(selected.nama)}"
                            ${IMG_FALLBACK_ATTR}
                            class="admin-proof-thumb"
                          />
                          <span class="text-xs font-semibold text-ink">
                            Lampiran Foto Bukti
                            <span class="meta-mono block">Klik untuk membuka ukuran penuh</span>
                          </span>
                        </a>`
                      : `<div class="admin-proof-empty">
                          ${icons.imageOff('icon-16 text-muted')}
                          <span class="meta-mono">${escHtml(selected.lampiran || 'Tanpa lampiran foto tambahan')}</span>
                        </div>`
                  }
                </div>
              </div>

              <fieldset class="admin-check-section">
                <div class="admin-check-section__head">
                  <legend class="admin-micro-label">Checklist Pemeriksaan Fisik</legend>
                  <span class="font-mono-id text-xs text-muted">${checkedCount}/4 · Min. 3 termasuk KTM Sesuai</span>
                </div>
                <div class="admin-check-grid">
                  ${CHECKS.map(
                    (c) => `
                    <label class="admin-check-pill ${cek[c.key] ? 'is-checked' : ''}">
                      <input type="checkbox" data-admin-cek="${c.key}" ${cek[c.key] ? 'checked' : ''} />
                      <span>${c.label}</span>
                    </label>
                  `
                  ).join('')}
                </div>
              </fieldset>

              <div class="admin-review-actions">
                <input
                  type="text"
                  id="admin-claim-note"
                  value="${escHtml(adminLocal.note)}"
                  placeholder="Catatan petugas (opsional, digunakan saat menolak atau arsip)..."
                  class="field-input admin-note-input"
                  maxlength="240"
                />
                <div class="admin-review-actions__btns">
                  <button
                    type="button"
                    data-admin-reject
                    ${adminLocal.deciding ? 'disabled' : ''}
                    class="secondary-btn admin-btn-reject"
                  >
                    Tolak Klaim
                  </button>
                  <button
                    type="button"
                    data-admin-approve
                    ${!canApprove || adminLocal.deciding ? 'disabled' : ''}
                    class="primary-btn admin-btn-approve"
                    title="${canApprove ? 'Setujui klaim dan serahkan barang' : 'Centang minimal 3 poin termasuk KTM Sesuai'}"
                  >
                    ${icons.check('icon-16')}
                    <span>Setujui &amp; Serahkan</span>
                  </button>
                </div>
              </div>
            `
            : ''
        }
      </section>
    </div>
  `;
}

/* ==================== TAB 2: KELOLA LAPORAN ==================== */
function getReportKategoriLabel(r) {
  return r?.kategori_nama || r?.kategori || '-';
}

function getReportPelaporInfo(r) {
  if (r?.pelapor && typeof r.pelapor === 'object') {
    return {
      nama: r.pelapor.nama || '-',
      nim: r.pelapor.nim || '-',
    };
  }
  return {
    nama: r?.pelapor || '-',
    nim: r?.nim || '-',
  };
}

function filterAdminReports(reports) {
  const q = adminLocal.repQuery.trim().toLowerCase();
  return (reports || []).filter((r) => {
    if (adminLocal.repTipe && r.tipe !== adminLocal.repTipe) return false;
    if (adminLocal.repStatus && r.status !== adminLocal.repStatus) return false;
    if (q) {
      const pel = getReportPelaporInfo(r);
      const hay = `${r.kode_laporan || ''} ${r.nama_barang || ''} ${getReportKategoriLabel(r)} ${r.gedung || ''} ${r.lokasi || ''} ${pel.nama} ${pel.nim}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function renderLaporanRows(filtered, approvedClaimByReport) {
  if (filtered.length === 0) {
    return `
      <tr>
        <td colspan="5" class="admin-table-empty">
          <div class="admin-empty-inline">
            ${renderEmptyMagnifierSvg()}
            <p class="mt-3 font-display text-base font-bold text-ink">Data tidak ditemukan</p>
            <p class="mt-1 text-xs text-muted">Tidak ada laporan yang cocok dengan filter atau kata kunci Anda.</p>
            <button type="button" data-rep-reset class="secondary-btn admin-btn-sm mt-3">
              Reset Semua Filter
            </button>
          </div>
        </td>
      </tr>
    `;
  }

  return filtered
    .map((r) => {
      const approvedClaim = approvedClaimByReport.get(r.id_laporan) || null;
      const pel = getReportPelaporInfo(r);
      const katLabel = getReportKategoriLabel(r);
      return `
        <tr>
          <td>
            <div class="admin-item-cell">
              <img
                src="${escHtml(resolveMediaUrl(r.foto))}"
                alt="${escHtml(r.nama_barang)}"
                ${IMG_FALLBACK_ATTR}
                class="admin-item-thumb"
              />
              <div class="min-w-0">
                <p class="admin-item-name">${escHtml(r.nama_barang)}</p>
                <p class="meta-mono truncate">#${escHtml(r.kode_laporan)} · ${escHtml(katLabel)}</p>
              </div>
            </div>
          </td>
          <td>
            <div class="flex-col gap-1">
              <span class="w-fit">${renderTipeBadge(r.tipe)}</span>
              <span class="meta-mono truncate" style="max-width:210px;" title="${escHtml(r.lokasi)}">
                ${escHtml(r.lokasi)} · ${escHtml(formatTanggalID(r.tanggal))}
              </span>
            </div>
          </td>
          <td>
            <p class="text-sm font-medium text-ink truncate" style="max-width:170px;">${escHtml(pel.nama)}</p>
            <p class="meta-mono">${escHtml(pel.nim)}</p>
          </td>
          <td>
            <select
              aria-label="Ubah status ${escHtml(r.nama_barang)}"
              data-rep-status="${r.id_laporan}"
              class="admin-status-select"
            >
              ${STATUS_OPTIONS.map(
                (st) => `<option value="${st}" ${r.status === st ? 'selected' : ''}>${st}</option>`
              ).join('')}
            </select>
          </td>
          <td class="text-right">
            <div class="admin-row-actions">
              <button
                type="button"
                data-rep-detail="${r.id_laporan}"
                class="admin-icon-btn"
                title="Detail laporan"
                aria-label="Detail ${escHtml(r.nama_barang)}"
              >
                ${icons.eye('icon-15')}
              </button>
              <button
                type="button"
                data-rep-edit="${r.id_laporan}"
                class="admin-icon-btn"
                title="Edit laporan"
                aria-label="Edit ${escHtml(r.nama_barang)}"
              >
                ${icons.edit3('icon-15')}
              </button>
              ${
                approvedClaim
                  ? `<button
                      type="button"
                      data-rep-print="${r.id_laporan}"
                      class="admin-icon-btn"
                      title="Cetak Berita Acara Serah Terima"
                      aria-label="Cetak Berita Acara ${escHtml(r.nama_barang)}"
                    >
                      ${icons.printer('icon-15')}
                    </button>`
                  : ''
              }
              <button
                type="button"
                data-rep-delete="${r.id_laporan}"
                class="admin-icon-btn admin-icon-btn--danger"
                title="Hapus laporan"
                aria-label="Hapus ${escHtml(r.nama_barang)}"
              >
                ${icons.trash2('icon-15')}
              </button>
            </div>
          </td>
        </tr>
      `;
    })
    .join('');
}

function renderLaporanTab(state, approvedClaimByReport) {
  const filtered = filterAdminReports(state.allReports);
  return `
    <section class="admin-panel-card" aria-label="Kelola semua laporan">
      <div class="admin-toolbar">
        <div class="admin-search-wrap">
          <span class="admin-search-wrap__icon">${icons.search('icon-15')}</span>
          <input
            type="search"
            id="admin-rep-search"
            value="${escHtml(adminLocal.repQuery)}"
            placeholder="Cari kode, barang, lokasi, atau pelapor..."
            class="field-input admin-search-input"
          />
        </div>

        <select id="admin-rep-tipe" aria-label="Filter tipe laporan" class="field-select admin-filter-select">
          <option value="" ${!adminLocal.repTipe ? 'selected' : ''}>Semua Tipe</option>
          <option value="Hilang" ${adminLocal.repTipe === 'Hilang' ? 'selected' : ''}>Hilang</option>
          <option value="Ditemukan" ${adminLocal.repTipe === 'Ditemukan' ? 'selected' : ''}>Ditemukan</option>
        </select>

        <select id="admin-rep-status" aria-label="Filter status laporan" class="field-select admin-filter-select">
          <option value="" ${!adminLocal.repStatus ? 'selected' : ''}>Semua Status</option>
          ${STATUS_OPTIONS.map(
            (st) => `<option value="${st}" ${adminLocal.repStatus === st ? 'selected' : ''}>${st}</option>`
          ).join('')}
        </select>

        <button type="button" data-admin-new-report class="primary-btn admin-btn-sm admin-toolbar-cta">
          ${icons.plus('icon-15')}
          <span>Tambah Laporan</span>
        </button>
      </div>

      <div class="data-table-wrap">
        <table class="admin-table" style="min-width:760px;">
          <thead>
            <tr>
              <th>Barang</th>
              <th>Tipe &amp; Lokasi</th>
              <th>Pelapor</th>
              <th>Status</th>
              <th class="text-right">Aksi</th>
            </tr>
          </thead>
          <tbody id="admin-rep-tbody">
            ${renderLaporanRows(filtered, approvedClaimByReport)}
          </tbody>
        </table>
      </div>
    </section>
  `;
}

/* ==================== TAB 3: DATA MASTER ==================== */
function renderPelaporRows(pelapor, allReports) {
  const q = adminLocal.pelSearch.trim().toLowerCase();
  const list = (pelapor || []).filter((p) => {
    if (!q) return true;
    return `${p.nama || ''} ${p.nim || ''} ${p.kontak || ''}`.toLowerCase().includes(q);
  });

  if (list.length === 0) {
    return `
      <tr>
        <td colspan="4" class="admin-table-empty">
          <div class="admin-empty-inline">
            ${renderEmptyMagnifierSvg()}
            <p class="mt-3 font-display text-base font-bold text-ink">Data tidak ditemukan</p>
            <p class="mt-1 text-xs text-muted">Tidak ada data pelapor yang sesuai dengan pencarian Anda.</p>
            ${
              q
                ? `<button type="button" data-pel-reset class="secondary-btn admin-btn-sm mt-3">Reset Pencarian</button>`
                : ''
            }
          </div>
        </td>
      </tr>
    `;
  }

  return list
    .map((p) => {
      const count = allReports.filter((r) => r.id_pelapor === p.id_pelapor).length;
      return `
        <tr>
          <td>
            <p class="text-sm font-semibold text-ink">${escHtml(p.nama)}</p>
            <p class="meta-mono">${escHtml(p.nim)}</p>
          </td>
          <td class="font-mono-id text-xs text-muted">${escHtml(p.kontak)}</td>
          <td class="font-mono-id text-sm font-semibold text-ink">${count}</td>
          <td class="text-right">
            <div class="admin-row-actions">
              <button
                type="button"
                data-pel-edit="${p.id_pelapor}"
                class="admin-icon-btn"
                title="Edit pelapor"
                aria-label="Edit ${escHtml(p.nama)}"
              >
                ${icons.edit3('icon-15')}
              </button>
              <button
                type="button"
                data-pel-delete="${p.id_pelapor}"
                class="admin-icon-btn admin-icon-btn--danger"
                title="Hapus pelapor"
                aria-label="Hapus ${escHtml(p.nama)}"
              >
                ${icons.trash2('icon-15')}
              </button>
            </div>
          </td>
        </tr>
      `;
    })
    .join('');
}

function renderMasterTab(state) {
  const isKat = adminLocal.masterSub === 'kategori';
  const kategori = state.kategori || [];
  const pelapor = state.pelapor || [];
  const allReports = state.allReports || [];

  const formHtml = isKat
    ? adminLocal.katFormOpen
      ? `
        <form id="admin-kat-form" novalidate class="admin-inline-form">
          <div class="admin-inline-form__head">
            <h3 class="text-sm font-bold text-ink">
              ${adminLocal.katEditId ? 'Ubah Kategori Barang' : 'Tambah Kategori Baru'}
            </h3>
            <button type="button" data-kat-cancel class="admin-icon-btn" aria-label="Tutup form" title="Tutup">
              ${icons.x('icon-14')}
            </button>
          </div>
          <div class="admin-inline-form__fields admin-inline-form__fields--2">
            <div>
              <label for="admin-kat-nama" class="admin-field-label">Nama Kategori</label>
              <input
                type="text"
                id="admin-kat-nama"
                value="${escHtml(adminLocal.katNama)}"
                placeholder="Mis. Aksesori Lab, Peralatan Kuliah"
                class="field-input"
              />
              <p id="err-admin-kat-nama" class="field-error hidden" role="alert"></p>
            </div>
            <div>
              <label for="admin-kat-clay" class="admin-field-label">Grup Ikon</label>
              <select id="admin-kat-clay" class="field-select">
                ${CLAY_KEYS.map(
                  (c) => `<option value="${c.value}" ${adminLocal.katClay === c.value ? 'selected' : ''}>${c.label}</option>`
                ).join('')}
              </select>
            </div>
          </div>
          <div class="admin-inline-form__foot">
            <button type="button" data-kat-cancel class="secondary-btn admin-btn-sm">Batal</button>
            <button type="submit" ${adminLocal.katSaving ? 'disabled' : ''} class="primary-btn admin-btn-sm">
              ${adminLocal.katSaving ? 'Menyimpan...' : adminLocal.katEditId ? 'Simpan Perubahan' : 'Simpan Kategori'}
            </button>
          </div>
        </form>
      `
      : ''
    : adminLocal.pelFormOpen
      ? `
        <form id="admin-pel-form" novalidate class="admin-inline-form">
          <div class="admin-inline-form__head">
            <h3 class="text-sm font-bold text-ink">
              ${adminLocal.pelEditId ? 'Ubah Data Pelapor' : 'Tambah Data Pelapor'}
            </h3>
            <button type="button" data-pel-cancel class="admin-icon-btn" aria-label="Tutup form" title="Tutup">
              ${icons.x('icon-14')}
            </button>
          </div>
          <div class="admin-inline-form__fields admin-inline-form__fields--3">
            <div>
              <label for="admin-pel-nama" class="admin-field-label">Nama Lengkap</label>
              <input
                type="text"
                id="admin-pel-nama"
                value="${escHtml(adminLocal.pelNama)}"
                placeholder="Mis. Ahmad Fauzi"
                class="field-input"
              />
              <p id="err-admin-pel-nama" class="field-error hidden" role="alert"></p>
            </div>
            <div>
              <label for="admin-pel-nim" class="admin-field-label">NIM / NIP</label>
              <input
                type="text"
                id="admin-pel-nim"
                value="${escHtml(adminLocal.pelNim)}"
                placeholder="Mis. 33126057"
                class="field-input font-mono-id"
              />
              <p id="err-admin-pel-nim" class="field-error hidden" role="alert"></p>
            </div>
            <div>
              <label for="admin-pel-kontak" class="admin-field-label">Kontak (HP / Email)</label>
              <input
                type="text"
                id="admin-pel-kontak"
                value="${escHtml(adminLocal.pelKontak)}"
                placeholder="0812xxxxxxxx atau email"
                class="field-input font-mono-id"
              />
              <p id="err-admin-pel-kontak" class="field-error hidden" role="alert"></p>
            </div>
          </div>
          <div class="admin-inline-form__foot">
            <button type="button" data-pel-cancel class="secondary-btn admin-btn-sm">Batal</button>
            <button type="submit" ${adminLocal.pelSaving ? 'disabled' : ''} class="primary-btn admin-btn-sm">
              ${adminLocal.pelSaving ? 'Menyimpan...' : adminLocal.pelEditId ? 'Simpan Perubahan' : 'Simpan Pelapor'}
            </button>
          </div>
        </form>
      `
      : '';

  const tableHtml = isKat
    ? `
      <div class="data-table-wrap">
        <table class="admin-table" style="min-width:540px;">
          <thead>
            <tr>
              <th>Nama Kategori</th>
              <th>Jumlah Laporan</th>
              <th class="text-right">Aksi</th>
            </tr>
          </thead>
          <tbody>
            ${
              kategori.length === 0
                ? `<tr><td colspan="3" class="admin-table-empty text-sm text-muted">Belum ada kategori barang.</td></tr>`
                : kategori
                    .map((k) => {
                      const count = allReports.filter((r) => r.id_kategori === k.id_kategori).length;
                      return `
                        <tr>
                          <td>
                            <div class="flex items-center gap-3">
                              ${renderClayBadge(k.clay_key || 'other', 24)}
                              <span class="text-sm font-semibold text-ink">${escHtml(k.nama_kategori)}</span>
                            </div>
                          </td>
                          <td class="font-mono-id text-sm font-semibold text-ink">${count}</td>
                          <td class="text-right">
                            <div class="admin-row-actions">
                              <button
                                type="button"
                                data-kat-edit="${k.id_kategori}"
                                class="admin-icon-btn"
                                title="Edit kategori"
                                aria-label="Edit ${escHtml(k.nama_kategori)}"
                              >
                                ${icons.edit3('icon-15')}
                              </button>
                              <button
                                type="button"
                                data-kat-delete="${k.id_kategori}"
                                class="admin-icon-btn admin-icon-btn--danger"
                                title="Hapus kategori"
                                aria-label="Hapus ${escHtml(k.nama_kategori)}"
                              >
                                ${icons.trash2('icon-15')}
                              </button>
                            </div>
                          </td>
                        </tr>
                      `;
                    })
                    .join('')
            }
          </tbody>
        </table>
      </div>
    `
    : `
      <div class="admin-sub-search">
        <div class="admin-search-wrap" style="max-width:340px;">
          <span class="admin-search-wrap__icon">${icons.search('icon-15')}</span>
          <input
            type="search"
            id="admin-pel-search"
            value="${escHtml(adminLocal.pelSearch)}"
            placeholder="Cari nama, NIM, atau kontak pelapor..."
            class="field-input admin-search-input"
          />
        </div>
      </div>
      <div class="data-table-wrap">
        <table class="admin-table" style="min-width:640px;">
          <thead>
            <tr>
              <th>Nama &amp; NIM</th>
              <th>Kontak</th>
              <th>Total Laporan</th>
              <th class="text-right">Aksi</th>
            </tr>
          </thead>
          <tbody id="admin-pel-tbody">
            ${renderPelaporRows(pelapor, allReports)}
          </tbody>
        </table>
      </div>
    `;

  return `
    <section class="admin-panel-card" aria-label="Data master kampus">
      <div class="admin-master-bar">
        <div role="tablist" aria-label="Pilih tabel data master" class="admin-segmented">
          <button
            type="button"
            role="tab"
            aria-selected="${isKat ? 'true' : 'false'}"
            data-master-sub="kategori"
            class="admin-segmented__btn ${isKat ? 'is-active' : ''}"
          >
            <span>Kategori Barang</span>
            <span class="font-mono-id admin-segmented__count">${kategori.length}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected="${!isKat ? 'true' : 'false'}"
            data-master-sub="pelapor"
            class="admin-segmented__btn ${!isKat ? 'is-active' : ''}"
          >
            <span>Data Pelapor</span>
            <span class="font-mono-id admin-segmented__count">${pelapor.length}</span>
          </button>
        </div>

        <button type="button" data-master-add class="primary-btn admin-btn-sm">
          ${icons.plus('icon-15')}
          <span>${isKat ? 'Tambah Kategori' : 'Tambah Pelapor'}</span>
        </button>
      </div>

      ${formHtml}
      ${tableHtml}
    </section>
  `;
}

/* ==================== TAB 4: REKAP & CETAK ==================== */
function getRekapFiltered(allReports) {
  return (allReports || []).filter(
    (l) =>
      (!adminLocal.appliedFrom || l.tanggal >= adminLocal.appliedFrom) &&
      (!adminLocal.appliedTo || l.tanggal <= adminLocal.appliedTo)
  );
}

function renderRekapTab(state) {
  const filtered = getRekapFiltered(state.allReports);
  const rekap = computeRekapLocal(
    state.allReports,
    state.kategori,
    adminLocal.appliedFrom,
    adminLocal.appliedTo
  );
  const total = rekap.total || 0;
  const hilangPct = total > 0 ? Math.round((rekap.hilang / total) * 100) : 0;
  const topKat = [...(rekap.byKategori || [])]
    .sort((a, b) => Number(b.count ?? b.jumlah ?? 0) - Number(a.count ?? a.jumlah ?? 0))
    .find((k) => Number(k.count ?? k.jumlah ?? 0) > 0);
  const topGedung = [...(rekap.byGedung || [])]
    .sort((a, b) => Number(b.count ?? b.jumlah ?? 0) - Number(a.count ?? a.jumlah ?? 0))
    .find((g) => Number(g.count ?? g.jumlah ?? 0) > 0);
  const hasDateFilter = Boolean(adminLocal.appliedFrom || adminLocal.appliedTo);

  return `
    <div class="flex-col gap-5">
      <section class="admin-panel-card admin-rekap-bar" aria-label="Filter dan ekspor rekap">
        <div class="admin-rekap-dates">
          <div class="admin-date-field">
            <label for="admin-rekap-from" class="admin-micro-label">Dari Tanggal</label>
            <input type="date" id="admin-rekap-from" value="${escHtml(adminLocal.draftFrom)}" class="field-input admin-date-input" />
          </div>
          <div class="admin-date-field">
            <label for="admin-rekap-to" class="admin-micro-label">Sampai Tanggal</label>
            <input type="date" id="admin-rekap-to" value="${escHtml(adminLocal.draftTo)}" class="field-input admin-date-input" />
          </div>
          <div class="admin-rekap-apply-group">
            <button type="button" data-rekap-apply class="secondary-btn admin-btn-sm">Terapkan</button>
            ${
              hasDateFilter || adminLocal.draftFrom || adminLocal.draftTo
                ? `<button type="button" data-rekap-reset class="text-link-btn text-xs">Reset</button>`
                : ''
            }
          </div>
        </div>

        <div class="admin-rekap-exports">
          <button type="button" data-rekap-csv class="secondary-btn admin-btn-sm">
            ${icons.download('icon-15')}
            <span>Unduh CSV</span>
          </button>
          <button type="button" data-rekap-pdf class="primary-btn admin-btn-sm">
            ${icons.printer('icon-15')}
            <span>Cetak Rekap PDF</span>
          </button>
        </div>
      </section>

      <section class="admin-rekap-summary" aria-label="Ringkasan statistik laporan">
        <div class="admin-summary-card">
          <p class="admin-micro-label">Hilang vs Ditemukan</p>
          <div class="admin-split-nums">
            <div>
              <span class="font-mono-id admin-summary-big text-ink">${rekap.hilang}</span>
              <span class="meta-mono block">Hilang</span>
            </div>
            <div class="text-right">
              <span class="font-mono-id admin-summary-big text-ink">${rekap.ditemukan}</span>
              <span class="meta-mono block">Ditemukan</span>
            </div>
          </div>
          <div class="admin-ratio-bar" aria-hidden="true">
            <span class="admin-ratio-bar__fill" style="width:${hilangPct}%;"></span>
          </div>
        </div>

        <div class="admin-summary-card">
          <div class="flex items-center justify-between gap-2">
            <p class="admin-micro-label">Status Penyelesaian</p>
            <span class="font-mono-id text-xs font-semibold text-ink">${rekap.resolutionRate}% selesai</span>
          </div>
          <dl class="admin-mini-dl">
            <div class="admin-mini-dl__row"><dt>Aktif</dt><dd class="font-mono-id">${rekap.aktif}</dd></div>
            <div class="admin-mini-dl__row"><dt>Cocok/Ditemukan</dt><dd class="font-mono-id">${rekap.cocok}</dd></div>
            <div class="admin-mini-dl__row"><dt>Dikembalikan</dt><dd class="font-mono-id">${rekap.dikembalikan}</dd></div>
            <div class="admin-mini-dl__row"><dt>Ditutup</dt><dd class="font-mono-id">${rekap.ditutup}</dd></div>
          </dl>
        </div>

        <div class="admin-summary-card">
          <p class="admin-micro-label">Total Terdata</p>
          <p class="font-mono-id admin-summary-hero text-ink">${rekap.total}</p>
          <p class="meta-mono">
            ${
              topKat
                ? `Terbanyak: ${escHtml(topKat.nama_kategori)} (${Number(topKat.count ?? topKat.jumlah ?? 0)})`
                : 'Belum ada data pada periode ini'
            }
          </p>
          <p class="meta-mono">
            ${
              topGedung
                ? `Area utama: ${escHtml(topGedung.gedung)} (${Number(topGedung.count ?? topGedung.jumlah ?? 0)})`
                : 'Periode seluruh waktu'
            }
          </p>
        </div>
      </section>

      <section class="admin-panel-card" aria-label="Pratinjau tabel rekap laporan">
        <div class="admin-table-card-head">
          <span class="text-sm font-semibold text-ink">Pratinjau Laporan (${filtered.length})</span>
          <span class="meta-mono">
            ${
              hasDateFilter
                ? `${adminLocal.appliedFrom ? formatTanggalID(adminLocal.appliedFrom) : 'Awal'} — ${adminLocal.appliedTo ? formatTanggalID(adminLocal.appliedTo) : 'Sekarang'}`
                : 'Semua periode'
            }
          </span>
        </div>

        <div class="data-table-wrap">
          <table class="admin-table" style="min-width:740px;">
            <thead>
              <tr>
                <th>Kode</th>
                <th>Barang</th>
                <th>Tipe</th>
                <th>Kategori</th>
                <th>Lokasi</th>
                <th>Tanggal</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              ${
                filtered.length === 0
                  ? `<tr>
                      <td colspan="7" class="admin-table-empty">
                        <div class="admin-empty-inline">
                          ${renderEmptyMagnifierSvg()}
                          <p class="mt-3 font-display text-base font-bold text-ink">Data tidak ditemukan</p>
                          <p class="mt-1 text-xs text-muted">Tidak ada laporan pada rentang tanggal tersebut.</p>
                        </div>
                      </td>
                    </tr>`
                  : filtered
                      .map(
                        (r) => `
                        <tr>
                          <td class="font-mono-id text-xs font-semibold text-ink">#${escHtml(r.kode_laporan)}</td>
                          <td class="text-sm font-semibold text-ink">${escHtml(r.nama_barang)}</td>
                          <td>${renderTipeBadge(r.tipe)}</td>
                          <td class="text-xs text-muted">${escHtml(getReportKategoriLabel(r))}</td>
                          <td class="text-xs text-muted">${escHtml(r.lokasi)}</td>
                          <td class="meta-mono">${escHtml(formatTanggalID(r.tanggal))}</td>
                          <td>${renderCaseStatusBadge(r.status)}</td>
                        </tr>
                      `
                      )
                      .join('')
              }
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `;
}

/* ==================== MAIN WORKSPACE SHELL ==================== */
export function renderAdminWorkspace(state) {
  const reports = state.allReports || [];
  const claims = state.claims || [];
  const activeTab = normalizeAdminTab(state.adminView);

  const byId = new Map(reports.map((r) => [r.id_laporan, r]));
  const pending = claims
    .filter((c) => (c.status || 'Menunggu') === 'Menunggu' && byId.has(c.id_laporan))
    .sort((a, b) => String(a.diajukan).localeCompare(String(b.diajukan)));

  const approvedClaimByReport = new Map();
  claims.forEach((c) => {
    if (c.status === 'Disetujui' && !approvedClaimByReport.has(c.id_laporan)) {
      approvedClaimByReport.set(c.id_laporan, c);
    }
  });

  const activeReportsCount = reports.filter(
    (r) => r.status === 'Aktif' || r.status === 'Cocok/Ditemukan'
  ).length;
  const returnedCount = reports.filter((r) => r.status === 'Dikembalikan').length;
  const totalCasesCount = reports.length;

  const stats = [
    { label: 'Menunggu Klaim', value: pending.length, alert: pending.length > 0 },
    { label: 'Laporan Aktif', value: activeReportsCount, alert: false },
    { label: 'Dikembalikan', value: returnedCount, alert: false },
    { label: 'Total Kasus', value: totalCasesCount, alert: false },
  ];

  let bodyHtml = '';
  if (activeTab === 'verifikasi') {
    bodyHtml = renderVerifikasiTab(state, pending, byId);
  } else if (activeTab === 'laporan') {
    bodyHtml = renderLaporanTab(state, approvedClaimByReport);
  } else if (activeTab === 'master') {
    bodyHtml = renderMasterTab(state);
  } else {
    bodyHtml = renderRekapTab(state);
  }

  return `
    <main class="page-container admin-wrap" data-admin-root>
      <header class="admin-page-head">
        <div class="min-w-0">
          <h1 class="admin-page-title">Pos Keamanan</h1>
          <p class="admin-page-subtitle">Verifikasi klaim, kelola data kampus, dan rekap laporan.</p>
        </div>
        <button
          type="button"
          data-admin-reset-demo
          class="admin-utility-btn no-print"
          title="Kembalikan data simulasi ke kondisi awal"
        >
          ${icons.refreshCw('icon-14')}
          <span>Reset Demo</span>
        </button>
      </header>

      <dl class="admin-stat-bar" aria-label="Ringkasan operasional Pos Keamanan">
        ${stats
          .map(
            (s) => `
            <div class="admin-stat-cell">
              <dt class="admin-stat-label">
                ${s.alert ? `<span class="admin-stat-dot" aria-hidden="true"></span>` : ''}
                <span>${s.label}</span>
              </dt>
              <dd class="font-mono-id admin-stat-val">${s.value}</dd>
            </div>
          `
          )
          .join('')}
      </dl>

      <nav class="admin-tabs no-print" aria-label="Menu Pos Keamanan">
        ${TABS.map((t) => {
          const active = activeTab === t.key;
          const showDot = t.key === 'verifikasi' && pending.length > 0;
          return `
            <button
              type="button"
              data-admin-tab="${t.key}"
              ${active ? 'aria-current="page"' : ''}
              class="admin-tab-btn ${active ? 'is-active' : ''}"
            >
              <span>${t.label}</span>
              ${
                showDot
                  ? `<span class="admin-tab-dot font-mono-id" aria-label="${pending.length} menunggu">${pending.length}</span>`
                  : ''
              }
            </button>
          `;
        }).join('')}
      </nav>

      <div data-admin-view-body>
        <p class="admin-tab-subtitle">${escHtml((TABS.find((t) => t.key === activeTab) || TABS[0]).subtitle)}</p>
        ${bodyHtml}
      </div>
    </main>
  `;
}

/* ==================== EVENT BINDINGS ==================== */
export function bindAdminWorkspace(container, state, handlers) {
  const root = container.querySelector('[data-admin-root]');
  if (!root) return;

  const rerenderAll = () => {
    container.innerHTML = renderAdminWorkspace(state);
    bindAdminWorkspace(container, state, handlers);
  };

  // Top utility: Reset Demo
  const resetDemoBtn = root.querySelector('[data-admin-reset-demo]');
  if (resetDemoBtn) {
    resetDemoBtn.addEventListener('click', () => handlers.onResetDemoData());
  }

  // Horizontal underline tabs
  root.querySelectorAll('[data-admin-tab], [data-admin-tab-jump]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.getAttribute('data-admin-tab') || btn.getAttribute('data-admin-tab-jump');
      adminLocal.note = '';
      handlers.onChangeView(next);
    });
  });

  const activeTab = normalizeAdminTab(state.adminView);

  /* ---------- TAB 1: VERIFIKASI KLAIM ---------- */
  if (activeTab === 'verifikasi') {
    const printLastBtn = root.querySelector('[data-admin-print-last]');
    if (printLastBtn && adminLocal.lastApproved) {
      printLastBtn.addEventListener('click', () => {
        const { report, claim } = adminLocal.lastApproved;
        if (!printHandover(report, claim, state.session.nama)) {
          handlers.onNotify('Pop-up diblokir browser. Izinkan pop-up untuk mencetak Berita Acara.', 'err');
        }
      });
    }
    const dismissLastBtn = root.querySelector('[data-admin-dismiss-last]');
    if (dismissLastBtn) {
      dismissLastBtn.addEventListener('click', () => {
        adminLocal.lastApproved = null;
        rerenderAll();
      });
    }

    root.querySelectorAll('[data-select-claim]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.selectedClaimId = Number(btn.getAttribute('data-select-claim'));
        adminLocal.note = '';
        rerenderAll();
      });
    });

    root.querySelectorAll('[data-admin-inspect]').forEach((btn) => {
      btn.addEventListener('click', () => {
        handlers.onInspectReport(Number(btn.getAttribute('data-admin-inspect')));
      });
    });

    const selected = state.claims.find((c) => c.id_klaim === state.selectedClaimId);
    const selectedReport = selected
      ? state.allReports.find((r) => r.id_laporan === selected.id_laporan)
      : null;

    if (selected && selectedReport) {
      root.querySelectorAll('[data-admin-cek]').forEach((cb) => {
        cb.addEventListener('change', (e) => {
          const key = cb.getAttribute('data-admin-cek');
          const nextCek = { ...EMPTY_CEK, ...(selected.cek || {}), [key]: e.target.checked };
          handlers.onUpdateClaimChecklist(selected.id_klaim, nextCek);
        });
      });

      const noteInput = root.querySelector('#admin-claim-note');
      if (noteInput) {
        noteInput.addEventListener('input', (e) => {
          adminLocal.note = e.target.value;
        });
      }

      const approveBtn = root.querySelector('[data-admin-approve]');
      if (approveBtn) {
        approveBtn.addEventListener('click', async () => {
          if (adminLocal.deciding) return;
          const cek = { ...EMPTY_CEK, ...(selected.cek || {}) };
          const checkedCount = Object.values(cek).filter(Boolean).length;
          if (!cek.ktm || checkedCount < 3) return;

          adminLocal.deciding = true;
          approveBtn.disabled = true;
          const snapshot = { report: { ...selectedReport }, claim: { ...selected, cek } };
          const note = adminLocal.note.trim();
          const ok = await handlers.onDecision(selected, 'approve', note);
          adminLocal.deciding = false;
          if (ok !== false) {
            adminLocal.note = '';
            adminLocal.lastApproved = snapshot;
            rerenderAll();
          } else {
            approveBtn.disabled = false;
          }
        });
      }

      const rejectBtn = root.querySelector('[data-admin-reject]');
      if (rejectBtn) {
        rejectBtn.addEventListener('click', async () => {
          if (adminLocal.deciding) return;
          adminLocal.deciding = true;
          rejectBtn.disabled = true;
          const note = adminLocal.note.trim();
          const ok = await handlers.onDecision(selected, 'reject', note);
          adminLocal.deciding = false;
          if (ok !== false) {
            adminLocal.note = '';
            rerenderAll();
          } else {
            rejectBtn.disabled = false;
          }
        });
      }
    }
    return;
  }

  /* ---------- TAB 2: KELOLA LAPORAN ---------- */
  if (activeTab === 'laporan') {
    const approvedClaimByReport = new Map();
    (state.claims || []).forEach((c) => {
      if (c.status === 'Disetujui' && !approvedClaimByReport.has(c.id_laporan)) {
        approvedClaimByReport.set(c.id_laporan, c);
      }
    });

    const newRepBtn = root.querySelector('[data-admin-new-report]');
    if (newRepBtn) newRepBtn.addEventListener('click', () => handlers.onOpenNewReport());

    const tbody = root.querySelector('#admin-rep-tbody');

    const bindRowEvents = () => {
      if (!tbody) return;
      tbody.querySelectorAll('[data-rep-status]').forEach((sel) => {
        sel.addEventListener('change', (e) => {
          handlers.onUpdateStatus(Number(sel.getAttribute('data-rep-status')), e.target.value);
        });
      });
      tbody.querySelectorAll('[data-rep-detail]').forEach((btn) => {
        btn.addEventListener('click', () => {
          handlers.onInspectReport(Number(btn.getAttribute('data-rep-detail')));
        });
      });
      tbody.querySelectorAll('[data-rep-edit]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const r = state.allReports.find((item) => item.id_laporan === Number(btn.getAttribute('data-rep-edit')));
          if (r) handlers.onEditReport(r);
        });
      });
      tbody.querySelectorAll('[data-rep-print]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const repId = Number(btn.getAttribute('data-rep-print'));
          const r = state.allReports.find((item) => item.id_laporan === repId);
          const c = approvedClaimByReport.get(repId);
          if (r && c && !printHandover(r, c, state.session.nama)) {
            handlers.onNotify('Pop-up diblokir browser. Izinkan pop-up untuk mencetak Berita Acara.', 'err');
          }
        });
      });
      tbody.querySelectorAll('[data-rep-delete]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const r = state.allReports.find((item) => item.id_laporan === Number(btn.getAttribute('data-rep-delete')));
          if (r) handlers.onRequestDeleteReport(r);
        });
      });
      const resetBtn = tbody.querySelector('[data-rep-reset]');
      if (resetBtn) {
        resetBtn.addEventListener('click', () => {
          adminLocal.repQuery = '';
          adminLocal.repTipe = '';
          adminLocal.repStatus = '';
          rerenderAll();
        });
      }
    };

    const patchRows = () => {
      if (!tbody) return;
      const filtered = filterAdminReports(state.allReports);
      tbody.innerHTML = renderLaporanRows(filtered, approvedClaimByReport);
      bindRowEvents();
    };

    bindRowEvents();

    const searchInput = root.querySelector('#admin-rep-search');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        adminLocal.repQuery = e.target.value;
        patchRows();
      });
    }
    const tipeSel = root.querySelector('#admin-rep-tipe');
    if (tipeSel) {
      tipeSel.addEventListener('change', (e) => {
        adminLocal.repTipe = e.target.value;
        patchRows();
      });
    }
    const statusSel = root.querySelector('#admin-rep-status');
    if (statusSel) {
      statusSel.addEventListener('change', (e) => {
        adminLocal.repStatus = e.target.value;
        patchRows();
      });
    }
    return;
  }

  /* ---------- TAB 3: DATA MASTER ---------- */
  if (activeTab === 'master') {
    root.querySelectorAll('[data-master-sub]').forEach((btn) => {
      btn.addEventListener('click', () => {
        adminLocal.masterSub = btn.getAttribute('data-master-sub');
        rerenderAll();
      });
    });

    const addBtn = root.querySelector('[data-master-add]');
    if (addBtn) {
      addBtn.addEventListener('click', () => {
        if (adminLocal.masterSub === 'kategori') {
          adminLocal.katFormOpen = true;
          adminLocal.katEditId = null;
          adminLocal.katNama = '';
          adminLocal.katClay = 'other';
        } else {
          adminLocal.pelFormOpen = true;
          adminLocal.pelEditId = null;
          adminLocal.pelNama = '';
          adminLocal.pelNim = '';
          adminLocal.pelKontak = '';
        }
        rerenderAll();
      });
    }

    if (adminLocal.masterSub === 'kategori') {
      const form = root.querySelector('#admin-kat-form');
      const namaEl = root.querySelector('#admin-kat-nama');
      const clayEl = root.querySelector('#admin-kat-clay');
      const errNama = root.querySelector('#err-admin-kat-nama');

      const validateKatNama = () => {
        const val = (namaEl?.value || '').trim();
        const msg = val.length < 2 ? 'Nama kategori minimal 2 karakter.' : '';
        setFieldError(namaEl, errNama, msg);
        return !msg;
      };

      if (namaEl) {
        namaEl.addEventListener('input', (e) => {
          adminLocal.katNama = e.target.value;
          if (namaEl.getAttribute('aria-invalid') === 'true') validateKatNama();
        });
        namaEl.addEventListener('blur', validateKatNama);
      }
      if (clayEl) {
        clayEl.addEventListener('change', (e) => {
          adminLocal.katClay = e.target.value;
        });
      }
      root.querySelectorAll('[data-kat-cancel]').forEach((btn) => {
        btn.addEventListener('click', () => {
          adminLocal.katFormOpen = false;
          adminLocal.katEditId = null;
          adminLocal.katNama = '';
          adminLocal.katClay = 'other';
          rerenderAll();
        });
      });

      if (form) {
        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          if (adminLocal.katSaving) return;
          if (!validateKatNama()) {
            namaEl?.focus();
            return;
          }
          adminLocal.katSaving = true;
          const submitBtn = form.querySelector('button[type="submit"]');
          if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.textContent = 'Menyimpan...';
          }
          const ok = adminLocal.katEditId
            ? await handlers.onUpdateKategori(adminLocal.katEditId, adminLocal.katNama.trim(), adminLocal.katClay)
            : await handlers.onAddKategori(adminLocal.katNama.trim(), adminLocal.katClay);
          adminLocal.katSaving = false;
          if (ok) {
            adminLocal.katFormOpen = false;
            adminLocal.katEditId = null;
            adminLocal.katNama = '';
            adminLocal.katClay = 'other';
          } else if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = adminLocal.katEditId ? 'Simpan Perubahan' : 'Simpan Kategori';
          }
        });
      }

      root.querySelectorAll('[data-kat-edit]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const k = state.kategori.find((item) => item.id_kategori === Number(btn.getAttribute('data-kat-edit')));
          if (!k) return;
          adminLocal.katFormOpen = true;
          adminLocal.katEditId = k.id_kategori;
          adminLocal.katNama = k.nama_kategori;
          adminLocal.katClay = k.clay_key || 'other';
          rerenderAll();
        });
      });

      root.querySelectorAll('[data-kat-delete]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const k = state.kategori.find((item) => item.id_kategori === Number(btn.getAttribute('data-kat-delete')));
          if (k) handlers.onRequestDeleteKategori(k);
        });
      });
    } else {
      const form = root.querySelector('#admin-pel-form');
      const namaEl = root.querySelector('#admin-pel-nama');
      const nimEl = root.querySelector('#admin-pel-nim');
      const kontakEl = root.querySelector('#admin-pel-kontak');
      const errNama = root.querySelector('#err-admin-pel-nama');
      const errNim = root.querySelector('#err-admin-pel-nim');
      const errKontak = root.querySelector('#err-admin-pel-kontak');

      const vNama = () => {
        const msg = (namaEl?.value || '').trim().length < 3 ? 'Nama pelapor minimal 3 karakter.' : '';
        setFieldError(namaEl, errNama, msg);
        return !msg;
      };
      const vNim = () => {
        const msg = (nimEl?.value || '').trim().length < 4 ? 'NIM/NIP minimal 4 karakter.' : '';
        setFieldError(nimEl, errNim, msg);
        return !msg;
      };
      const vKontak = () => {
        const val = (kontakEl?.value || '').trim();
        const msg = !isValidKontak(val) ? 'Masukkan nomor HP (08.../62...) atau email valid.' : '';
        setFieldError(kontakEl, errKontak, msg);
        return !msg;
      };

      if (namaEl) {
        namaEl.addEventListener('input', (e) => {
          adminLocal.pelNama = e.target.value;
          if (namaEl.getAttribute('aria-invalid') === 'true') vNama();
        });
        namaEl.addEventListener('blur', vNama);
      }
      if (nimEl) {
        nimEl.addEventListener('input', (e) => {
          adminLocal.pelNim = e.target.value;
          if (nimEl.getAttribute('aria-invalid') === 'true') vNim();
        });
        nimEl.addEventListener('blur', vNim);
      }
      if (kontakEl) {
        kontakEl.addEventListener('input', (e) => {
          adminLocal.pelKontak = e.target.value;
          if (kontakEl.getAttribute('aria-invalid') === 'true') vKontak();
        });
        kontakEl.addEventListener('blur', vKontak);
      }

      root.querySelectorAll('[data-pel-cancel]').forEach((btn) => {
        btn.addEventListener('click', () => {
          adminLocal.pelFormOpen = false;
          adminLocal.pelEditId = null;
          adminLocal.pelNama = '';
          adminLocal.pelNim = '';
          adminLocal.pelKontak = '';
          rerenderAll();
        });
      });

      if (form) {
        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          if (adminLocal.pelSaving) return;
          const ok1 = vNama();
          const ok2 = vNim();
          const ok3 = vKontak();
          if (!ok1 || !ok2 || !ok3) return;

          adminLocal.pelSaving = true;
          const submitBtn = form.querySelector('button[type="submit"]');
          if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.textContent = 'Menyimpan...';
          }
          const payload = {
            nama: adminLocal.pelNama.trim(),
            nim: adminLocal.pelNim.trim(),
            kontak: adminLocal.pelKontak.trim(),
          };
          const ok = adminLocal.pelEditId
            ? await handlers.onUpdatePelapor(adminLocal.pelEditId, payload)
            : await handlers.onAddPelapor(payload);
          adminLocal.pelSaving = false;
          if (ok) {
            adminLocal.pelFormOpen = false;
            adminLocal.pelEditId = null;
            adminLocal.pelNama = '';
            adminLocal.pelNim = '';
            adminLocal.pelKontak = '';
          } else if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = adminLocal.pelEditId ? 'Simpan Perubahan' : 'Simpan Pelapor';
          }
        });
      }

      const pelTbody = root.querySelector('#admin-pel-tbody');
      const bindPelRows = () => {
        if (!pelTbody) return;
        pelTbody.querySelectorAll('[data-pel-edit]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const p = state.pelapor.find((item) => item.id_pelapor === Number(btn.getAttribute('data-pel-edit')));
            if (!p) return;
            adminLocal.pelFormOpen = true;
            adminLocal.pelEditId = p.id_pelapor;
            adminLocal.pelNama = p.nama;
            adminLocal.pelNim = p.nim;
            adminLocal.pelKontak = p.kontak;
            rerenderAll();
          });
        });
        pelTbody.querySelectorAll('[data-pel-delete]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const p = state.pelapor.find((item) => item.id_pelapor === Number(btn.getAttribute('data-pel-delete')));
            if (p) handlers.onRequestDeletePelapor(p);
          });
        });
        const resetPel = pelTbody.querySelector('[data-pel-reset]');
        if (resetPel) {
          resetPel.addEventListener('click', () => {
            adminLocal.pelSearch = '';
            rerenderAll();
          });
        }
      };

      bindPelRows();

      const pelSearchInput = root.querySelector('#admin-pel-search');
      if (pelSearchInput) {
        pelSearchInput.addEventListener('input', (e) => {
          adminLocal.pelSearch = e.target.value;
          if (pelTbody) {
            pelTbody.innerHTML = renderPelaporRows(state.pelapor, state.allReports);
            bindPelRows();
          }
        });
      }
    }
    return;
  }

  /* ---------- TAB 4: REKAP & CETAK ---------- */
  const fromEl = root.querySelector('#admin-rekap-from');
  const toEl = root.querySelector('#admin-rekap-to');
  if (fromEl) {
    fromEl.addEventListener('change', (e) => {
      adminLocal.draftFrom = e.target.value;
    });
  }
  if (toEl) {
    toEl.addEventListener('change', (e) => {
      adminLocal.draftTo = e.target.value;
    });
  }

  const applyBtn = root.querySelector('[data-rekap-apply]');
  if (applyBtn) {
    applyBtn.addEventListener('click', () => {
      adminLocal.appliedFrom = adminLocal.draftFrom;
      adminLocal.appliedTo = adminLocal.draftTo;
      rerenderAll();
    });
  }

  const resetBtn = root.querySelector('[data-rekap-reset]');
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      adminLocal.draftFrom = '';
      adminLocal.draftTo = '';
      adminLocal.appliedFrom = '';
      adminLocal.appliedTo = '';
      rerenderAll();
    });
  }

  const csvBtn = root.querySelector('[data-rekap-csv]');
  if (csvBtn) {
    csvBtn.addEventListener('click', () => {
      const filtered = getRekapFiltered(state.allReports);
      if (filtered.length === 0) {
        handlers.onNotify('Tidak ada data laporan pada rentang tanggal yang dipilih.', 'info');
        return;
      }
      exportReportsCSV(filtered);
      handlers.onNotify(`Rekap CSV (${filtered.length} laporan) berhasil diunduh.`, 'ok');
    });
  }

  const pdfBtn = root.querySelector('[data-rekap-pdf]');
  if (pdfBtn) {
    pdfBtn.addEventListener('click', () => {
      const filtered = getRekapFiltered(state.allReports);
      const rekap = computeRekapLocal(
        state.allReports,
        state.kategori,
        adminLocal.appliedFrom,
        adminLocal.appliedTo
      );
      if (
        !printRekap(rekap, filtered, {
          fromDate: adminLocal.appliedFrom,
          toDate: adminLocal.appliedTo,
        })
      ) {
        handlers.onNotify('Pop-up diblokir browser. Izinkan pop-up untuk mencetak PDF.', 'err');
      }
    });
  }
}
