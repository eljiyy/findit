// Slide-over ItemDetailDrawer view — Strict Role-Aware Actions & Privacy Protection

import { icons } from '../icons.js';
import { escHtml, printClaimProof } from '../printDocs.js';
import { IMG_FALLBACK_ATTR, resolveMediaUrl } from '../api.js';
import { ADMIN_WA_NUMBER, VERIF_OPTIONS, formatRelativeTimeID, formatTanggalID } from '../state.js';
import {
  bindDropZone,
  renderCaseStatusBadge,
  renderDropZone,
  renderStatusTracker,
  renderTipeBadge,
  renderVerifBadge,
} from '../ui.js';

const CLAIM_QUESTIONS = [
  { id: 'ciri', label: 'Ciri khusus apa yang tidak terlihat di foto?', hint: 'Goresan, stiker, atau tanda di bagian dalam.' },
  { id: 'terakhir', label: 'Kapan dan di mana terakhir Anda memilikinya?', hint: 'Perkiraan jam beserta ruang atau gedung.' },
  { id: 'rahasia', label: 'Detail apa yang hanya diketahui pemilik?', hint: 'Wallpaper, nama di kartu, atau isi dompet.' },
];

function completedSteps(report, claim) {
  if (claim?.status === 'Disetujui' || report.status === 'Dikembalikan') return 3;
  if (report.status === 'Cocok/Ditemukan') return 2;
  return claim ? 1 : 0;
}

const drawerDraft = {
  reportId: null,
  answers: {},
  errors: {},
  file: null,
  rawFile: null,
  fileError: '',
  submitting: false,
  verifDraft: 'Valid',
  catatanDraft: '',
};

export function resetDrawerDraft(report) {
  drawerDraft.reportId = report ? report.id_laporan : null;
  drawerDraft.answers = {};
  drawerDraft.errors = {};
  drawerDraft.file = null;
  drawerDraft.rawFile = null;
  drawerDraft.fileError = '';
  drawerDraft.submitting = false;
  drawerDraft.verifDraft = report ? report.verifikasi : 'Valid';
  drawerDraft.catatanDraft = report?.catatan_admin || '';
}

export function renderItemDetailDrawer(state) {
  const { inspectId, allReports, session, claims } = state;
  if (!inspectId) return '';

  const report = allReports.find((r) => r.id_laporan === inspectId);
  if (!report) return '';

  if (drawerDraft.reportId !== report.id_laporan) {
    resetDrawerDraft(report);
  }

  const isAdmin = session?.role === 'admin';
  const isOwner = Boolean(session && !isAdmin && report.pelapor?.nim === session.nim);
  const isClosed = report.status === 'Dikembalikan' || report.status === 'Ditutup';
  const isMasked = Boolean(report.kontak_disamarkan || report.kontak_termasking);
  const posWaNumber = report.kontak_pos_keamanan || ADMIN_WA_NUMBER;

  const reportClaims = (claims || []).filter((c) => c.id_laporan === report.id_laporan);
  const pickActiveClaim = (list) =>
    list.find((c) => (c.status || 'Menunggu') === 'Menunggu') ||
    list.find((c) => c.status === 'Disetujui') ||
    list[0];
  const claim = isAdmin
    ? pickActiveClaim(reportClaims)
    : session
      ? pickActiveClaim(reportClaims.filter((c) => c.nim === session.nim))
      : undefined;
  const completed = isAdmin || claim ? completedSteps(report, claim) : 0;

  // Strict role-aware rule: ONLY students on open Ditemukan items that are NOT their own report
  const canStudentSubmitClaim =
    !isAdmin &&
    !isOwner &&
    !claim &&
    report.tipe === 'Ditemukan' &&
    (report.status === 'Aktif' || report.status === 'Cocok/Ditemukan');

  const answersListHtml = claim
    ? `
      <dl class="flex-col divide-y border-y">
        ${(claim.jawaban || [])
          .map(
            (a, i) => `
            <div class="flex-col gap-1 py-4">
              <dt class="text-sm text-muted">
                <span class="font-mono-id" style="margin-right:0.5rem;">${i + 1}.</span>
                ${escHtml(a.pertanyaan)}
              </dt>
              <dd class="text-15 leading-6 text-ink">${escHtml(a.jawaban)}</dd>
            </div>
          `
          )
          .join('')}
        <div class="kv-row">
          <dt class="text-sm text-muted">Lampiran</dt>
          <dd class="meta-mono text-right">${escHtml(claim.lampiran || 'Tidak ada')}</dd>
        </div>
        ${
          claim.lampiran_url
            ? `<div class="py-4">
                <img
                  src="${escHtml(resolveMediaUrl(claim.lampiran_url))}"
                  alt="Lampiran ${escHtml(claim.lampiran || 'bukti klaim')}"
                  ${IMG_FALLBACK_ATTR}
                  class="aspect-4-3 rounded-lg"
                />
              </div>`
            : ''
        }
      </dl>
    `
    : '';

  const exportButtonHtml = `
    <button
      type="button"
      data-drawer-export
      ${!claim ? 'disabled' : ''}
      ${!claim ? 'title="Tersedia setelah klaim diajukan"' : ''}
      class="secondary-btn flex-1 px-4 text-sm"
    >
      ${icons.fileDown('icon-16')}
      <span>Cetak Bukti Klaim</span>
    </button>
  `;

  let middleBodyHtml = '';
  if (isAdmin) {
    middleBodyHtml = `
      <section class="drawer-section">
        <div class="flex items-center justify-between gap-2">
          <h3 class="text-base font-semibold text-ink">Panel Petugas · Pos Keamanan</h3>
          <span class="font-mono-id text-xs text-muted">${reportClaims.length} klaim</span>
        </div>
        ${
          claim
            ? `
              <p class="meta-mono">Klaim aktif: ${escHtml(claim.nama)} (${escHtml(claim.nim)}) · ${escHtml(formatRelativeTimeID(claim.diajukan))}</p>
              ${answersListHtml}
            `
            : `<p class="text-sm leading-6 text-muted">Belum ada pengajuan klaim masuk untuk laporan ini.</p>`
        }
        <div class="flex-col gap-2 border-t pt-5">
          <label for="admin-verif" class="text-sm font-semibold text-ink">Status Verifikasi Laporan</label>
          <div class="flex gap-3">
            <select id="admin-verif" class="field-input field-input--lg flex-1" data-drawer-verif-select>
              ${VERIF_OPTIONS.map(
                (v) => `<option value="${v}" ${drawerDraft.verifDraft === v ? 'selected' : ''}>${v}</option>`
              ).join('')}
            </select>
            <button type="button" data-drawer-verif-save class="secondary-btn px-4 text-sm">Simpan</button>
          </div>
          <div data-drawer-catatan-wrap style="display:${drawerDraft.verifDraft === 'Tidak Valid' ? 'block' : 'none'};">
            <label for="admin-verif-catatan" class="sr-only">Alasan penolakan</label>
            <textarea
              id="admin-verif-catatan"
              rows="2"
              data-drawer-catatan
              placeholder="Alasan penolakan (wajib)"
              class="field-textarea field-textarea--muted mt-2"
            >${escHtml(drawerDraft.catatanDraft)}</textarea>
          </div>
        </div>
      </section>
    `;
  } else if (isOwner) {
    middleBodyHtml = `
      <section class="drawer-section">
        <h3 class="text-base font-semibold text-ink">Laporan Milik Anda</h3>
        <p class="text-sm leading-6 text-muted">
          ${
            isClosed
              ? `Laporan ini sudah berstatus ${escHtml(report.status)} dan terkunci sebagai arsip kampus.`
              : 'Klaim dari pengguna lain akan diperiksa oleh Petugas Pos Keamanan. Anda dapat mengubah atau menghapus laporan ini selama masih aktif.'
          }
        </p>
      </section>
    `;
  } else if (claim) {
    middleBodyHtml = `
      <section class="drawer-section">
        <h3 class="text-base font-semibold text-ink">Jawaban Verifikasi Anda</h3>
        <p class="meta-mono">Diajukan ${escHtml(formatRelativeTimeID(claim.diajukan))}</p>
        ${
          claim.status === 'Ditolak'
            ? `<div class="rejection-note-box" role="note">${icons.alertCircle('icon-16 shrink-0')}<div><span class="rejection-note-box__title">Klaim Tidak Valid:</span> <span>${escHtml(claim.catatan || 'Bukti verifikasi belum sesuai dengan data fisik barang di Pos Keamanan.')}</span></div></div>`
            : claim.status === 'Disetujui'
              ? `<p class="text-sm font-medium text-emerald-800">Klaim Anda telah diverifikasi valid oleh Pos Keamanan.</p>`
              : ''
        }
        ${answersListHtml}
      </section>
    `;
  } else if (canStudentSubmitClaim) {
    middleBodyHtml = `
      <section aria-labelledby="q-title" class="drawer-section" style="gap:1.25rem;">
        <div class="flex-col gap-2">
          <h3 id="q-title" class="text-base font-semibold text-ink">Ajukan Klaim Kepemilikan</h3>
          <p class="drawer-micro-guide">
            1. Jawab verifikasi → 2. Tunggu cek Pos Keamanan → 3. Ambil &amp; cetak Berita Acara
          </p>
        </div>
        ${CLAIM_QUESTIONS.map((q, i) => {
          const err = drawerDraft.errors[q.id];
          const fieldId = `claim-${q.id}`;
          return `
            <div class="flex-col gap-2">
              <label for="${fieldId}" class="text-sm font-semibold text-ink">
                <span class="font-mono-id text-muted" style="margin-right:0.5rem;">${i + 1}.</span>
                ${escHtml(q.label)}
              </label>
              <textarea
                id="${fieldId}"
                rows="2"
                data-claim-q="${q.id}"
                ${err ? 'aria-invalid="true"' : ''}
                aria-describedby="${err ? `${fieldId}-error` : `${fieldId}-hint`}"
                class="field-textarea field-textarea--muted"
                style="min-height:72px;"
              >${escHtml(drawerDraft.answers[q.id] || '')}</textarea>
              <div data-claim-err-slot="${q.id}">
                ${
                  err
                    ? `<p id="${fieldId}-error" class="field-error">${icons.alertCircle('icon-16')}<span>${escHtml(err)}</span></p>`
                    : `<p id="${fieldId}-hint" class="meta-mono">${escHtml(q.hint)}</p>`
                }
              </div>
            </div>
          `;
        }).join('')}
      </section>
      <section class="drawer-section" data-drawer-dz-wrap>
        ${renderDropZone({
          id: 'claim-proof',
          label: 'Bukti kepemilikan (opsional)',
          hint: 'JPG, PNG, WEBP · maks. 2 MB',
          accept: 'image/jpeg,image/png,image/webp',
          value: drawerDraft.file,
          error: drawerDraft.fileError,
        })}
      </section>
    `;
  } else if (isClosed) {
    middleBodyHtml = `
      <section class="drawer-section">
        <h3 class="text-base font-semibold text-ink">Kasus Telah Selesai</h3>
        <p class="text-sm leading-6 text-muted">
          Laporan ini berstatus <strong>${escHtml(report.status)}</strong> dan tidak lagi menerima pengajuan klaim baru.
        </p>
      </section>
    `;
  } else {
    middleBodyHtml = `
      <section class="drawer-section">
        <h3 class="text-base font-semibold text-ink">Menemukan Barang Ini?</h3>
        <p class="text-sm leading-6 text-muted">
          Laporan ini adalah pengumuman barang <strong>Hilang</strong>. Jika Anda menemukannya di area kampus, serahkan ke Pos Keamanan atau hubungi petugas lewat tombol di bawah.
        </p>
      </section>
    `;
  }

  let footerHtml = '';
  if (isAdmin) {
    footerHtml = `
      <div class="flex flex-wrap gap-3">
        <button type="button" data-drawer-open-admin class="primary-btn flex-1 px-4 text-sm">
          <span>Kelola di Pos Keamanan →</span>
        </button>
        <button type="button" data-drawer-edit class="secondary-btn px-4 text-sm">
          ${icons.edit3('icon-16')}
          <span>Edit</span>
        </button>
        <button type="button" data-drawer-delete class="danger-outline-btn" aria-label="Hapus laporan ${escHtml(report.kode_laporan)}" title="Hapus laporan">
          ${icons.trash2('icon-16')}
        </button>
      </div>
    `;
  } else if (isOwner) {
    footerHtml = `
      <div class="flex flex-wrap gap-3">
        ${
          !isClosed
            ? `<button type="button" data-drawer-edit class="secondary-btn flex-1 px-4 text-sm">
                ${icons.edit3('icon-16')}
                <span>Edit Laporan</span>
              </button>`
            : ''
        }
        <button type="button" data-drawer-delete class="danger-outline-btn ${isClosed ? 'flex-1' : ''} px-4 text-sm" aria-label="Hapus laporan ${escHtml(report.kode_laporan)}">
          ${icons.trash2('icon-16')}
          <span>Hapus Laporan</span>
        </button>
      </div>
    `;
  } else if (claim) {
    const waHref = `https://wa.me/${posWaNumber}?text=${encodeURIComponent(
      [
        `Halo Petugas Pos Keamanan FindIt Polibatam, saya menindaklanjuti klaim ${claim.kode} untuk #${report.kode_laporan} "${report.nama_barang}".`,
        ...(claim.jawaban || []).map((a, i) => `${i + 1}. ${a.pertanyaan}\n   ${a.jawaban}`),
        `Lampiran: ${claim.lampiran ? `${claim.lampiran} (saya kirim di chat ini)` : 'tidak ada'}`,
      ].join('\n')
    )}`;
    footerHtml = `
      <div class="flex flex-col gap-3 sm-row">
        <a href="${escHtml(waHref)}" target="_blank" rel="noopener noreferrer" class="primary-btn flex-1 px-4 text-sm">
          ${icons.messageCircle('icon-16')}
          <span>Hubungi Pos Keamanan</span>
        </a>
        ${exportButtonHtml}
      </div>
    `;
  } else if (canStudentSubmitClaim) {
    footerHtml = `
      <div class="flex flex-col gap-3 sm-row">
        <button
          type="submit"
          form="claim-form"
          ${drawerDraft.submitting ? 'disabled aria-busy="true"' : 'aria-busy="false"'}
          class="primary-btn flex-1 px-4 text-sm"
          style="height:44px;"
          data-drawer-submit-btn
        >
          ${drawerDraft.submitting ? 'Memproses…' : 'Ajukan Klaim Kepemilikan'}
        </button>
      </div>
    `;
  } else if (!isClosed) {
    const waFoundHref = `https://wa.me/${posWaNumber}?text=${encodeURIComponent(
      `Halo Pos Keamanan FindIt Polibatam, saya memiliki informasi terkait laporan barang hilang #${report.kode_laporan} (${report.nama_barang}).`
    )}`;
    footerHtml = `
      <a href="${escHtml(waFoundHref)}" target="_blank" rel="noopener noreferrer" class="primary-btn w-full px-4 text-sm">
        ${icons.messageCircle('icon-16')}
        <span>Hubungi Pos Keamanan via WhatsApp</span>
      </a>
    `;
  } else {
    footerHtml = `
      <button type="button" data-drawer-close class="secondary-btn w-full px-4 text-sm">
        Tutup Detail
      </button>
    `;
  }

  const guideQuestions = Array.isArray(report.bukti_pertanyaan) ? report.bukti_pertanyaan : [];
  const eyebrowLabel = report.tipe === 'Ditemukan' ? 'Barang Temuan' : 'Barang Hilang';

  return `
    <div class="modal-claim drawer-root" data-drawer-root>
      <div class="drawer-overlay" data-drawer-close aria-hidden="true"></div>
      <aside role="dialog" aria-modal="true" aria-labelledby="claim-title" class="drawer-panel">
        <header class="drawer-header">
          <div class="flex items-center justify-between gap-3">
            <p class="meta-mono uppercase-track">
              <span class="text-ink">#${escHtml(report.kode_laporan)}</span> · ${escHtml(eyebrowLabel)}
            </p>
            <button type="button" data-drawer-close class="icon-btn" aria-label="Tutup panel">
              ${icons.x('icon-20')}
            </button>
          </div>

          <div class="drawer-photo-wrap">
            <button
              type="button"
              data-lightbox-open
              class="drawer-photo-trigger"
              aria-label="Perbesar foto ${escHtml(report.nama_barang)}"
            >
              <img src="${escHtml(resolveMediaUrl(report.foto))}" alt="${escHtml(report.nama_barang)}" ${IMG_FALLBACK_ATTR} class="drawer-detail-photo" />
              <span class="drawer-photo-zoom-pill">
                ${icons.search('icon-12')}
                <span>Perbesar Foto</span>
              </span>
            </button>
          </div>

          <div class="flex-col min-w-0 gap-2">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <h2 id="claim-title" class="font-display text-lg font-bold leading-6 tracking-editorial text-ink">
                ${escHtml(report.nama_barang)}
              </h2>
              <time datetime="${escHtml(report.dibuat)}" class="meta-mono">
                ${escHtml(formatRelativeTimeID(report.dibuat, report.tanggal))}
              </time>
            </div>
            <div class="flex flex-wrap gap-2">
              ${renderTipeBadge(report.tipe)}
              ${renderCaseStatusBadge(report.status)}
              ${report.verifikasi !== 'Valid' ? renderVerifBadge(report.verifikasi) : ''}
            </div>
          </div>
        </header>

        <form id="claim-form" novalidate class="drawer-body">
          ${
            claim || canStudentSubmitClaim
              ? `<section class="drawer-section drawer-section--compact">
                  <div class="flex items-center justify-between gap-3">
                    <p class="meta-mono uppercase-track">Progres Klaim</p>
                    ${claim ? `<p class="meta-mono text-ink">${escHtml(claim.kode)}</p>` : ''}
                  </div>
                  ${renderStatusTracker(completed)}
                </section>`
              : ''
          }

          ${middleBodyHtml}

          <section class="drawer-section drawer-section--last">
            <p class="meta-mono uppercase-track">Detail Laporan</p>
            <p class="text-15 leading-6 text-ink">${escHtml(report.ciri)}</p>
            ${
              guideQuestions.length
                ? `<div class="flex-col gap-1">
                    <p class="meta-mono">Poin verifikasi petugas:</p>
                    <ul class="flex-col gap-1 text-xs text-muted" style="padding-left:1rem;list-style:disc;">
                      ${guideQuestions.map((q) => `<li>${escHtml(q)}</li>`).join('')}
                    </ul>
                  </div>`
                : ''
            }
            <dl class="drawer-meta-grid">
              <div class="drawer-meta-cell">
                <dt>Gedung</dt>
                <dd>${escHtml(report.gedung)}</dd>
              </div>
              <div class="drawer-meta-cell">
                <dt>Kategori</dt>
                <dd>${escHtml(report.kategori_nama || '-')}</dd>
              </div>
              <div class="drawer-meta-cell">
                <dt>Lokasi</dt>
                <dd>${escHtml(report.lokasi)}</dd>
              </div>
              <div class="drawer-meta-cell">
                <dt>Tanggal</dt>
                <dd class="font-mono-id">${escHtml(formatTanggalID(report.tanggal))}</dd>
              </div>
            </dl>
            <dl class="divide-y border-b">
              <div class="kv-row">
                <dt class="text-muted">Pelapor</dt>
                <dd class="font-medium text-ink text-right">${escHtml(report.pelapor?.nama || '-')} (${escHtml(report.pelapor?.nim || '-')})</dd>
              </div>
              <div class="kv-row">
                <dt class="text-muted">Kontak</dt>
                <dd class="inline-flex items-center gap-1-5 font-medium text-ink text-right">
                  ${isMasked ? icons.lock('icon-14', 'Disamarkan') : ''}
                  <span class="font-mono-id">${escHtml(report.kontak)}</span>
                </dd>
              </div>
            </dl>
            ${
              isMasked
                ? `<div class="drawer-privacy-pill" role="note">
                    ${icons.lock('icon-14 shrink-0')}
                    <span>Kontak disamarkan demi privasi pelapor · Hubungi via Pos Keamanan</span>
                  </div>`
                : ''
            }
          </section>
        </form>

        <footer class="drawer-footer">${footerHtml}</footer>
      </aside>

      <div class="photo-lightbox" data-photo-lightbox aria-hidden="true" role="dialog" aria-modal="true" aria-label="Pratinjau foto ${escHtml(report.nama_barang)}">
        <div class="photo-lightbox__backdrop" data-lightbox-close></div>
        <div class="photo-lightbox__stage">
          <button type="button" data-lightbox-close class="photo-lightbox__close" aria-label="Tutup pratinjau foto">
            ${icons.x('icon-20')}
          </button>
          <img
            src="${escHtml(resolveMediaUrl(report.foto))}"
            alt="${escHtml(report.nama_barang)}"
            ${IMG_FALLBACK_ATTR}
            class="photo-lightbox__img"
          />
          <p class="photo-lightbox__caption">
            <span class="font-mono-id">#${escHtml(report.kode_laporan)}</span> · ${escHtml(report.nama_barang)}
          </p>
        </div>
      </div>
    </div>
  `;
}

let escHandler = null;

export function bindItemDetailDrawer(container, state, handlers) {
  if (escHandler) {
    window.removeEventListener('keydown', escHandler);
    escHandler = null;
  }

  const root = container.querySelector('[data-drawer-root]');
  if (!root) return;

  const report = state.allReports.find((r) => r.id_laporan === state.inspectId);
  if (!report) return;

  const isAdmin = state.session?.role === 'admin';
  const reportClaims = (state.claims || []).filter((c) => c.id_laporan === report.id_laporan);
  const pickActiveClaim = (list) =>
    list.find((c) => (c.status || 'Menunggu') === 'Menunggu') ||
    list.find((c) => c.status === 'Disetujui') ||
    list[0];
  const claim = isAdmin
    ? pickActiveClaim(reportClaims)
    : state.session
      ? pickActiveClaim(reportClaims.filter((c) => c.nim === state.session.nim))
      : undefined;
  const completed = isAdmin || claim ? completedSteps(report, claim) : 0;

  const lightboxEl = root.querySelector('[data-photo-lightbox]');
  let lightboxOpen = false;
  const setLightboxOpen = (open) => {
    lightboxOpen = open;
    if (lightboxEl) {
      lightboxEl.classList.toggle('is-open', open);
      lightboxEl.setAttribute('aria-hidden', open ? 'false' : 'true');
    }
  };

  const openLightboxBtn = root.querySelector('[data-lightbox-open]');
  if (openLightboxBtn) {
    openLightboxBtn.addEventListener('click', () => setLightboxOpen(true));
  }
  root.querySelectorAll('[data-lightbox-close]').forEach((el) => {
    el.addEventListener('click', () => setLightboxOpen(false));
  });

  escHandler = (e) => {
    if (e.key === 'Escape') {
      if (lightboxOpen) {
        setLightboxOpen(false);
      } else {
        handlers.onClose();
      }
    }
  };
  window.addEventListener('keydown', escHandler);

  root.querySelectorAll('[data-drawer-close]').forEach((btn) => {
    btn.addEventListener('click', () => handlers.onClose());
  });

  const openAdminBtn = root.querySelector('[data-drawer-open-admin]');
  if (openAdminBtn) {
    openAdminBtn.addEventListener('click', () => handlers.onOpenAdmin?.());
  }

  const exportBtn = root.querySelector('[data-drawer-export]');
  if (exportBtn && claim) {
    exportBtn.addEventListener('click', () => {
      if (!printClaimProof(report, claim, completed)) {
        handlers.onNotify('Pop-up diblokir browser. Izinkan pop-up untuk mencetak PDF.', 'err');
      }
    });
  }

  const editBtn = root.querySelector('[data-drawer-edit]');
  if (editBtn) editBtn.addEventListener('click', () => handlers.onEdit(report));

  const delBtn = root.querySelector('[data-drawer-delete]');
  if (delBtn) delBtn.addEventListener('click', () => handlers.onRequestDelete(report));

  const verifSelect = root.querySelector('[data-drawer-verif-select]');
  const catatanWrap = root.querySelector('[data-drawer-catatan-wrap]');
  const catatanEl = root.querySelector('[data-drawer-catatan]');
  const verifSave = root.querySelector('[data-drawer-verif-save]');

  if (verifSelect) {
    verifSelect.addEventListener('change', (e) => {
      drawerDraft.verifDraft = e.target.value;
      if (catatanWrap) {
        catatanWrap.style.display = drawerDraft.verifDraft === 'Tidak Valid' ? 'block' : 'none';
      }
    });
  }
  if (catatanEl) {
    catatanEl.addEventListener('input', (e) => {
      drawerDraft.catatanDraft = e.target.value;
    });
  }
  if (verifSave) {
    verifSave.addEventListener('click', () => {
      handlers.onUpdateVerifikasi(report.id_laporan, drawerDraft.verifDraft, drawerDraft.catatanDraft);
    });
  }

  // Question inputs with live blur + input validation
  root.querySelectorAll('[data-claim-q]').forEach((ta) => {
    const qId = ta.getAttribute('data-claim-q');
    const qDef = CLAIM_QUESTIONS.find((item) => item.id === qId);
    const renderQMsg = (err) => {
      const slot = root.querySelector(`[data-claim-err-slot="${qId}"]`);
      if (err) {
        ta.setAttribute('aria-invalid', 'true');
        ta.setAttribute('aria-describedby', `claim-${qId}-error`);
        if (slot) {
          slot.innerHTML = `<p id="claim-${qId}-error" class="field-error">${icons.alertCircle('icon-14')}<span>${escHtml(err)}</span></p>`;
        }
      } else {
        ta.removeAttribute('aria-invalid');
        ta.setAttribute('aria-describedby', `claim-${qId}-hint`);
        if (slot && qDef) {
          slot.innerHTML = `<p id="claim-${qId}-hint" class="meta-mono">${escHtml(qDef.hint)}</p>`;
        }
      }
    };

    ta.addEventListener('input', (e) => {
      drawerDraft.answers[qId] = e.target.value;
      if (drawerDraft.errors[qId] && e.target.value.trim().length >= 3) {
        drawerDraft.errors[qId] = '';
        renderQMsg('');
      }
    });

    ta.addEventListener('blur', (e) => {
      const val = e.target.value.trim();
      if (val.length < 3) {
        const msg = 'Jawaban verifikasi wajib diisi (minimal 3 karakter).';
        drawerDraft.errors[qId] = msg;
        renderQMsg(msg);
      } else if (drawerDraft.errors[qId]) {
        drawerDraft.errors[qId] = '';
        renderQMsg('');
      }
    });
  });

  // DropZone (strict 2 MB limit aligned with backend uploadMiddleware)
  const dzWrap = root.querySelector('[data-drawer-dz-wrap]');
  const refreshDropZone = () => {
    if (!dzWrap) return;
    dzWrap.innerHTML = renderDropZone({
      id: 'claim-proof',
      label: 'Bukti kepemilikan (opsional)',
      hint: 'JPG, PNG, WEBP · maks. 2 MB',
      accept: 'image/jpeg,image/png,image/webp',
      value: drawerDraft.file,
      error: drawerDraft.fileError,
    });
    bindClaimDz();
  };

  const bindClaimDz = () => {
    if (!dzWrap) return;
    bindDropZone(dzWrap, 'claim-proof', {
      onSelect: (f) => {
        const validExt = /\.(jpe?g|png|webp)$/i.test(f.name);
        const validMime = ['image/jpeg', 'image/png', 'image/webp'].includes(f.type);
        if (!validMime && !validExt) {
          drawerDraft.fileError = 'Format tidak didukung. Gunakan JPG, PNG, atau WEBP.';
          refreshDropZone();
          return;
        }
        if (f.size > 2 * 1024 * 1024) {
          drawerDraft.fileError = 'Ukuran file maksimal 2 MB.';
          refreshDropZone();
          return;
        }
        drawerDraft.fileError = '';
        drawerDraft.rawFile = f;
        const reader = new FileReader();
        reader.onload = () => {
          drawerDraft.file = {
            name: f.name,
            size: f.size,
            type: f.type,
            previewUrl: String(reader.result),
          };
          refreshDropZone();
        };
        reader.readAsDataURL(f);
      },
      onClear: () => {
        drawerDraft.file = null;
        drawerDraft.rawFile = null;
        drawerDraft.fileError = '';
        refreshDropZone();
      },
    });
  };
  bindClaimDz();

  // Claim form submit with double-submit guard
  const form = root.querySelector('#claim-form');
  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (drawerDraft.submitting) return;
      if (!state.session) {
        handlers.onRequireLogin();
        return;
      }
      const nextErrors = {};
      CLAIM_QUESTIONS.forEach((q) => {
        if ((drawerDraft.answers[q.id] || '').trim().length < 3) {
          nextErrors[q.id] = 'Jawaban wajib diisi, minimal 3 karakter.';
        }
      });
      drawerDraft.errors = nextErrors;

      CLAIM_QUESTIONS.forEach((q) => {
        const ta = root.querySelector(`#claim-${q.id}`);
        const slot = root.querySelector(`[data-claim-err-slot="${q.id}"]`);
        if (ta && slot) {
          const err = nextErrors[q.id];
          if (err) {
            ta.setAttribute('aria-invalid', 'true');
            ta.setAttribute('aria-describedby', `claim-${q.id}-error`);
            slot.innerHTML = `<p id="claim-${q.id}-error" class="field-error">${icons.alertCircle('icon-16')}<span>${escHtml(err)}</span></p>`;
          } else {
            ta.removeAttribute('aria-invalid');
            ta.setAttribute('aria-describedby', `claim-${q.id}-hint`);
            slot.innerHTML = `<p id="claim-${q.id}-hint" class="meta-mono">${escHtml(q.hint)}</p>`;
          }
        }
      });

      const firstInvalid = CLAIM_QUESTIONS.find((q) => nextErrors[q.id]);
      if (firstInvalid) {
        root.querySelector(`#claim-${firstInvalid.id}`)?.focus();
        return;
      }

      const submitBtn = root.querySelector('[data-drawer-submit-btn]');
      drawerDraft.submitting = true;
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.setAttribute('aria-busy', 'true');
        submitBtn.textContent = 'Memproses…';
      }

      await handlers.onSubmitClaim(
        report,
        CLAIM_QUESTIONS.map((q) => ({ pertanyaan: q.label, jawaban: drawerDraft.answers[q.id].trim() })),
        drawerDraft.rawFile
      );

      drawerDraft.submitting = false;
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.setAttribute('aria-busy', 'false');
        submitBtn.textContent = 'Ajukan Klaim Kepemilikan';
      }
    });
  }
}
