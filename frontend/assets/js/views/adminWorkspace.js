// Admin Command Desk Workspace (6 operational & master data views)

import { icons } from '../icons.js';
import { escHtml, printHandover, printRekap } from '../printDocs.js';
import { IMG_FALLBACK_ATTR, resolveMediaUrl } from '../api.js';
import { computeRekapLocal, formatRelativeTimeID, formatTanggalID, parseTimestampSafe } from '../state.js';
import { renderCaseStatusBadge, renderScoreBadge, renderTipeBadge } from '../ui.js';
import { bindEmbeddedAdminTab, renderEmbeddedAdminTab } from './studentDashboard.js';

const VIEW_LABEL = {
  antrean: 'Antrean Verifikasi',
  log: 'Log Barang Masuk',
  arsip: 'Arsip Serah Terima',
  statistik: 'Statistik Bulanan',
  kategori: 'Kategori Barang',
  pelapor: 'Data Pelapor',
};

const CHECKS = [
  { key: 'ktm', label: 'Identitas KTM' },
  { key: 'foto', label: 'Bukti Foto' },
  { key: 'waktu', label: 'Kecocokan Waktu/Lokasi' },
  { key: 'saksi', label: 'Konfirmasi Saksi' },
];

const EMPTY_CEK = { ktm: false, foto: false, waktu: false, saksi: false };

const adminLocal = {
  rejecting: false,
  reason: '',
};

function waLink(claim, report) {
  const message = `Halo ${claim.nama}, ini Pos Keamanan FindIt Polibatam terkait klaim ${claim.kode} untuk "${report.nama_barang}" (#${report.kode_laporan}). `;
  const contact = (claim.kontak || '').trim();
  if (/@/.test(contact)) {
    return `mailto:${contact}?subject=${encodeURIComponent(`Klaim ${claim.kode}`)}&body=${encodeURIComponent(message)}`;
  }
  const digits = contact.replace(/\D/g, '');
  const phone = digits.startsWith('0') ? `62${digits.slice(1)}` : digits;
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}

export function renderAdminWorkspace(state) {
  const reports = state.allReports || [];
  const claims = state.claims || [];
  const session = state.session;
  const view = state.adminView || 'antrean';

  const byId = new Map(reports.map((r) => [r.id_laporan, r]));
  const pending = claims
    .filter((c) => (c.status || 'Menunggu') === 'Menunggu' && byId.has(c.id_laporan))
    .sort((a, b) => String(a.diajukan).localeCompare(String(b.diajukan)));

  let selectedId = state.selectedClaimId;
  if (!pending.some((c) => c.id_klaim === selectedId)) {
    selectedId = pending[0]?.id_klaim ?? null;
    state.selectedClaimId = selectedId;
  }

  const month = new Date().toISOString().slice(0, 7);
  const tersimpan = reports.filter(
    (r) => r.tipe === 'Ditemukan' && (r.status === 'Aktif' || r.status === 'Cocok/Ditemukan')
  ).length;
  const selesaiBulanIni = reports.filter(
    (r) => (r.status === 'Dikembalikan' || r.status === 'Ditutup') && String(r.tanggal).startsWith(month)
  ).length;
  const durations = claims
    .map((c) => {
      const r = byId.get(c.id_laporan);
      return r ? Math.max(0, (parseTimestampSafe(c.diajukan) - parseTimestampSafe(r.dibuat)) / 3600000) : null;
    })
    .filter((h) => h !== null && !Number.isNaN(h));
  const avgJam = durations.length ? (durations.reduce((a, b) => a + b, 0) / durations.length).toFixed(1) : '—';

  const kpis = [
    { label: 'Perlu Verifikasi', value: String(pending.length), caption: 'klaim menunggu', alert: pending.length > 0 },
    { label: 'Tersimpan di Pos', value: String(tersimpan), caption: 'barang temuan aktif', alert: false },
    { label: 'Selesai Bulan Ini', value: String(selesaiBulanIni), caption: 'diserahkan / ditutup', alert: false },
    { label: 'Rata-rata Klaim', value: avgJam === '—' ? avgJam : `${avgJam} Jam`, caption: 'laporan → klaim', alert: false },
  ];

  const selected = pending.find((c) => c.id_klaim === selectedId) || null;
  const selectedReport = selected ? byId.get(selected.id_laporan) : null;
  const cek = { ...EMPTY_CEK, ...(selected?.cek || {}) };
  const checkedCount = Object.values(cek).filter(Boolean).length;
  const canApprove = Boolean(cek.ktm && checkedCount >= 3);

  const archive = reports
    .filter((r) => r.status === 'Dikembalikan' || r.status === 'Ditutup')
    .map((r) => ({
      report: r,
      claim: claims.find((c) => c.id_laporan === r.id_laporan && c.status === 'Disetujui'),
    }));

  const navItem = (key, count) => {
    const active = view === key;
    return `
      <li>
        <button
          type="button"
          data-admin-nav="${key}"
          ${active ? 'aria-current="page"' : ''}
          class="admin-rail__nav-btn ${active ? 'is-active' : ''}"
        >
          <span>${VIEW_LABEL[key]}</span>
          ${count !== undefined && count > 0 ? `<span class="font-mono-id admin-rail__badge">${count}</span>` : ''}
        </button>
      </li>
    `;
  };

  let mainContentHtml = '';
  if (view === 'antrean') {
    mainContentHtml = `
      <div class="triage">
        <section aria-label="Antrean klaim" class="triage-queue-scroll">
          <div class="flex items-center justify-between border-b px-5 py-3">
            <p class="meta-mono uppercase-track">
              <span class="text-ink">${pending.length}</span> klaim · terlama dulu
            </p>
          </div>
          ${
            pending.length === 0
              ? `<p class="px-5 py-12 text-15 text-muted">Antrean kosong. Semua klaim sudah diputuskan.</p>`
              : `<ul class="divide-y triage-queue-list">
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
                            class="triage__queue-btn ${active ? 'is-active' : ''}"
                          >
                            <span class="font-mono-id text-xs text-ink">
                              <span class="font-semibold">#${escHtml(r.kode_laporan)}</span>
                              <span class="text-muted"> · ${escHtml(c.kode)}</span>
                            </span>
                            ${renderScoreBadge(c.skor)}
                            <span class="truncate text-sm font-semibold text-ink">${escHtml(r.nama_barang)}</span>
                            <time datetime="${escHtml(c.diajukan)}" class="meta-mono text-right">${escHtml(formatRelativeTimeID(c.diajukan))}</time>
                            <span class="meta-mono truncate" style="grid-column:span 2 / span 2;">
                              NIM ${escHtml(c.nim)} · ${escHtml(c.nama)}
                            </span>
                          </button>
                        </li>
                      `;
                    })
                    .join('')}
                </ul>`
          }
        </section>

        <section aria-label="Panel inspeksi" class="flex-col min-w-0">
          ${
            selected && selectedReport
              ? `
                <div class="flex-col gap-2 border-b px-6 py-5">
                  <p class="meta-mono">
                    <span class="text-ink">${escHtml(selected.kode)}</span> · diajukan ${escHtml(formatRelativeTimeID(selected.diajukan))}
                  </p>
                  <div class="flex flex-wrap items-center justify-between gap-3">
                    <h2 class="font-display text-2xl font-bold tracking-editorial text-ink">
                      ${escHtml(selectedReport.nama_barang)}
                    </h2>
                    ${renderScoreBadge(selected.skor)}
                  </div>
                  <p class="text-sm text-muted">
                    ${escHtml(selected.nama)} · <span class="font-mono-id">NIM ${escHtml(selected.nim)}</span>
                  </p>
                </div>

                <div class="triage__detail-split divide-y">
                  <div class="flex-col gap-4 p-6">
                    <p class="meta-mono uppercase-track">Data barang di pos</p>
                    <img src="${escHtml(resolveMediaUrl(selectedReport.foto))}" alt="${escHtml(selectedReport.nama_barang)}" ${IMG_FALLBACK_ATTR} class="aspect-4-3" />
                    <div class="flex flex-wrap gap-2">
                      ${renderTipeBadge(selectedReport.tipe)}
                      ${renderCaseStatusBadge(selectedReport.status)}
                    </div>
                    <dl class="flex-col gap-2 text-sm">
                      ${[
                        ['Kode', `#${selectedReport.kode_laporan}`],
                        ['Lokasi', selectedReport.lokasi],
                        ['Tanggal', formatTanggalID(selectedReport.tanggal)],
                      ]
                        .map(
                          ([k, v]) => `
                          <div class="flex justify-between gap-4">
                            <dt class="text-muted">${k}</dt>
                            <dd class="font-mono-id text-right text-xs text-ink">${escHtml(v)}</dd>
                          </div>
                        `
                        )
                        .join('')}
                    </dl>
                    <p class="text-sm leading-6 text-ink">${escHtml(selectedReport.ciri)}</p>
                    <button type="button" data-admin-inspect="${selectedReport.id_laporan}" class="text-link-btn w-fit">
                      Buka laporan lengkap
                    </button>
                  </div>

                  <div class="flex-col gap-4 p-6">
                    <p class="meta-mono uppercase-track">Bukti klaim mahasiswa</p>
                    ${
                      selected.lampiran_url
                        ? `<img src="${escHtml(resolveMediaUrl(selected.lampiran_url))}" alt="Lampiran ${escHtml(selected.lampiran || 'bukti')}" ${IMG_FALLBACK_ATTR} class="aspect-4-3" />`
                        : `<div class="empty-proof-box">
                            ${icons.imageOff('icon-20 text-muted')}
                            <span class="meta-mono">${escHtml(selected.lampiran ? selected.lampiran : 'Tanpa lampiran foto')}</span>
                          </div>`
                    }
                    <ol class="flex-col gap-3">
                      ${(selected.jawaban || [])
                        .map(
                          (a, i) => `
                          <li class="flex-col gap-1">
                            <span class="text-xs text-muted">
                              <span class="font-mono-id" style="margin-right:0.25rem;">${i + 1}.</span>
                              ${escHtml(a.pertanyaan)}
                            </span>
                            <span class="text-sm leading-6 text-ink">${escHtml(a.jawaban)}</span>
                          </li>
                        `
                        )
                        .join('')}
                    </ol>
                  </div>
                </div>

                <fieldset class="flex-col gap-3 border-b px-6 py-5">
                  <legend class="sr-only">Checklist verifikasi</legend>
                  <div class="flex items-center justify-between gap-3">
                    <p class="meta-mono uppercase-track">Checklist verifikasi</p>
                    <p class="font-mono-id text-xs text-ink" data-admin-cek-count>${checkedCount}/4</p>
                  </div>
                  <div class="grid-2-sm" style="gap:0.5rem;">
                    ${CHECKS.map(
                      (c) => `
                      <label class="check-pill ${cek[c.key] ? 'is-checked' : ''}">
                        <input type="checkbox" data-admin-cek="${c.key}" ${cek[c.key] ? 'checked' : ''} />
                        <span>${c.label}</span>
                      </label>
                    `
                    ).join('')}
                  </div>
                  <p id="approve-rule" class="meta-mono">
                    Minimal 3 poin, termasuk Identitas KTM, untuk menyetujui.
                  </p>
                </fieldset>

                ${
                  adminLocal.rejecting
                    ? `<div class="flex-col gap-2 border-b px-6 py-5">
                        <label for="reject-reason" class="text-sm font-semibold text-ink">Alasan penolakan</label>
                        <textarea
                          id="reject-reason"
                          rows="2"
                          placeholder="Misalnya: ciri yang disebutkan tidak sesuai barang di pos."
                          class="field-textarea field-textarea--muted"
                        >${escHtml(adminLocal.reason)}</textarea>
                      </div>`
                    : ''
                }

                <div class="admin-actions-bar">
                  <button
                    type="button"
                    data-admin-approve
                    ${!canApprove ? 'disabled' : ''}
                    aria-describedby="approve-rule"
                    class="primary-btn flex-1 px-4 text-sm"
                  >
                    ${icons.printer('icon-16')}
                    <span>Setujui &amp; Cetak Bukti Serah Terima (PDF)</span>
                  </button>
                  ${
                    adminLocal.rejecting
                      ? `<button type="button" data-admin-confirm-reject class="danger-solid-btn">
                          ${icons.check('icon-16')}
                          <span>Konfirmasi tolak</span>
                        </button>
                        <button type="button" data-admin-cancel-reject class="icon-btn" aria-label="Batal menolak">
                          ${icons.x('icon-16')}
                        </button>`
                      : `<button type="button" data-admin-start-reject class="danger-outline-btn">
                          Tolak Klaim
                        </button>`
                  }
                  <a
                    href="${escHtml(waLink(selected, selectedReport))}"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="secondary-btn px-4 text-sm"
                    aria-label="Kabari ${escHtml(selected.nama)} via WhatsApp"
                  >
                    ${icons.messageCircle('icon-16')}
                    <span>Kabari</span>
                  </a>
                </div>
              `
              : `<div class="flex-col flex-1 items-start gap-2 px-6 py-12">
                  ${icons.alertCircle('icon-20 text-muted')}
                  <p class="text-15 text-muted">Pilih klaim dari antrean untuk mulai inspeksi.</p>
                </div>`
          }
        </section>
      </div>
    `;
  } else if (view === 'arsip') {
    mainContentHtml = `
      <div class="app-card data-table-wrap overflow-hidden">
        ${
          archive.length === 0
            ? `<p class="px-6 py-12 text-15 text-muted">Belum ada barang yang diserahkan.</p>`
            : `<table class="data-table data-table--sm data-table--plain" style="min-width:760px;">
                <thead class="meta-mono uppercase-track" style="border-bottom:1px solid var(--border-hairline);">
                  <tr>
                    <th class="th-pad-archive">Kode</th>
                    <th class="th-pad-archive">Barang</th>
                    <th class="th-pad-archive">Penerima</th>
                    <th class="th-pad-archive">Tanggal</th>
                    <th class="th-pad-archive">Status</th>
                    <th class="th-pad-archive text-right">Bukti</th>
                  </tr>
                </thead>
                <tbody>
                  ${archive
                    .map(
                      ({ report: r, claim }) => `
                      <tr>
                        <td class="font-mono-id td-pad-archive text-xs font-semibold">#${escHtml(r.kode_laporan)}</td>
                        <td class="td-pad-archive font-semibold text-ink">${escHtml(r.nama_barang)}</td>
                        <td class="td-pad-archive">
                          ${
                            claim
                              ? `${escHtml(claim.nama)}<span class="meta-mono block">NIM ${escHtml(claim.nim)}</span>`
                              : `<span class="text-muted">—</span>`
                          }
                        </td>
                        <td class="meta-mono td-pad-archive">${escHtml(formatTanggalID(r.tanggal))}</td>
                        <td class="td-pad-archive">${renderCaseStatusBadge(r.status)}</td>
                        <td class="td-pad-archive text-right">
                          ${
                            claim
                              ? `<button type="button" data-archive-print="${r.id_laporan}" class="text-link-btn" style="min-height:44px;">Cetak ulang</button>`
                              : `<span class="meta-mono">Tanpa klaim</span>`
                          }
                        </td>
                      </tr>
                    `
                    )
                    .join('')}
                </tbody>
              </table>`
        }
      </div>
    `;
  } else if (view === 'log') {
    mainContentHtml = renderEmbeddedAdminTab('moderasi', state);
  } else if (view === 'statistik') {
    mainContentHtml = renderEmbeddedAdminTab('rekap', state);
  } else if (view === 'kategori') {
    mainContentHtml = renderEmbeddedAdminTab('kategori', state);
  } else if (view === 'pelapor') {
    mainContentHtml = renderEmbeddedAdminTab('pelapor', state);
  }

  return `
    <div class="admin-workspace" data-admin-root>
      <aside class="admin-rail no-print">
        <div class="admin-rail__head">
          <span class="font-display text-xl font-extrabold tracking-hero">FindIt</span>
          <span class="font-mono-id admin-rail__pill">Admin // Pos Keamanan</span>
        </div>

        <nav aria-label="Navigasi admin" class="admin-rail__nav">
          <div class="flex-col gap-2">
            <p class="font-mono-id px-3 uppercase-track" style="font-size:11px;color:rgba(249,248,246,0.6);">Operasional</p>
            <ul class="flex-col gap-1">
              ${navItem('antrean', pending.length)}
              ${navItem('log')}
              ${navItem('arsip')}
              ${navItem('statistik')}
            </ul>
          </div>
          <div class="flex-col gap-2">
            <p class="font-mono-id px-3 uppercase-track" style="font-size:11px;color:rgba(249,248,246,0.6);">Master data</p>
            <ul class="flex-col gap-1">
              ${navItem('kategori')}
              ${navItem('pelapor')}
            </ul>
          </div>
        </nav>

        <div class="admin-rail__foot">
          <button type="button" data-admin-export-rekap class="admin-rail__export-btn">
            ${icons.fileDown('icon-16')}
            <span>Export Rekap PDF</span>
          </button>
          <div class="flex-col gap-2">
            <div class="flex items-center gap-2 min-w-0">
              <span class="account-avatar" style="background-color:rgba(249,248,246,0.16);color:#F9F8F6;" aria-hidden="true">
                ${
                  session.avatar_url
                    ? `<img src="${escHtml(resolveMediaUrl(session.avatar_url))}" alt="${escHtml(session.nama)}" ${IMG_FALLBACK_ATTR} class="account-avatar__img" />`
                    : escHtml((session.nama?.[0] || 'A').toUpperCase())
                }
              </span>
              <div class="min-w-0 flex-1">
                <p class="truncate text-sm font-semibold">${escHtml(session.nama)}</p>
                <p class="font-mono-id truncate" style="font-size:11px;color:rgba(249,248,246,0.65);">NIP ${escHtml(session.nim)}</p>
              </div>
            </div>
            <button
              type="button"
              data-admin-open-settings
              class="admin-rail__export-btn w-full"
            >
              ${icons.settings('icon-16')}
              <span>Pengaturan Akun</span>
            </button>
            <button
              type="button"
              data-admin-logout
              class="admin-rail__export-btn w-full"
              aria-label="Keluar dari akun"
            >
              ${icons.logOut('icon-16')}
              <span>Keluar</span>
            </button>
          </div>
          <button
            type="button"
            data-admin-open-feed
            class="text-link-btn w-fit"
            style="color:rgba(249,248,246,0.8);font-weight:500;"
          >
            Lihat feed publik
          </button>
        </div>
      </aside>

      <main class="admin-main">
        <header class="admin-header-bar">
          <div class="flex-col gap-2">
            <p class="meta-mono">/admin/command-desk · ${escHtml(VIEW_LABEL[view].toLowerCase())}</p>
            <h1 class="font-display text-3xl font-bold tracking-hero text-ink">
              ${VIEW_LABEL[view]}
            </h1>
          </div>
          <p class="meta-mono">
            ${escHtml(new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))}
          </p>
        </header>

        <dl class="kpi-strip">
          ${kpis
            .map(
              (k) => `
              <div class="kpi-strip__card">
                <dt class="font-mono-id flex items-center gap-2 uppercase-track text-muted" style="font-size:11px;">
                  ${k.alert ? `<span aria-hidden="true" style="width:6px;height:6px;border-radius:9999px;background:var(--accent-clay);"></span>` : ''}
                  ${k.label}
                </dt>
                <dd class="font-mono-id kpi-stat-val text-ink">${escHtml(k.value)}</dd>
                <dd class="meta-mono">${k.caption}</dd>
              </div>
            `
            )
            .join('')}
        </dl>

        <div data-admin-view-body>
          ${mainContentHtml}
        </div>
      </main>
    </div>
  `;
}

export function bindAdminWorkspace(container, state, handlers) {
  const root = container.querySelector('[data-admin-root]');
  if (!root) return;

  const rerenderAll = () => {
    container.innerHTML = renderAdminWorkspace(state);
    bindAdminWorkspace(container, state, handlers);
  };

  root.querySelectorAll('[data-admin-nav]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.getAttribute('data-admin-nav');
      adminLocal.rejecting = false;
      adminLocal.reason = '';
      handlers.onChangeView(next);
    });
  });

  const exportBtn = root.querySelector('[data-admin-export-rekap]');
  if (exportBtn) {
    exportBtn.addEventListener('click', () => {
      const rekap = computeRekapLocal(state.allReports, state.kategori);
      if (!printRekap(rekap, state.allReports)) {
        handlers.onNotify('Pop-up diblokir browser. Izinkan pop-up untuk mengekspor PDF.', 'err');
      }
    });
  }

  const logoutBtn = root.querySelector('[data-admin-logout]');
  if (logoutBtn) logoutBtn.addEventListener('click', () => handlers.onLogout());

  const settingsBtn = root.querySelector('[data-admin-open-settings]');
  if (settingsBtn) settingsBtn.addEventListener('click', () => handlers.onOpenSettings?.());

  const feedBtn = root.querySelector('[data-admin-open-feed]');
  if (feedBtn) feedBtn.addEventListener('click', () => handlers.onOpenFeed());

  const view = state.adminView || 'antrean';

  if (view === 'antrean') {
    root.querySelectorAll('[data-select-claim]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.selectedClaimId = Number(btn.getAttribute('data-select-claim'));
        adminLocal.rejecting = false;
        adminLocal.reason = '';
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

      const approveBtn = root.querySelector('[data-admin-approve]');
      if (approveBtn) {
        approveBtn.addEventListener('click', () => {
          const cek = { ...EMPTY_CEK, ...(selected.cek || {}) };
          const checkedCount = Object.values(cek).filter(Boolean).length;
          if (!cek.ktm || checkedCount < 3) return;
          const printed = printHandover(selectedReport, { ...selected, cek }, state.session.nama);
          if (!printed) {
            handlers.onNotify('Pop-up diblokir. Bukti serah terima bisa dicetak ulang dari Arsip.', 'info');
          }
          handlers.onDecision(selected, 'approve');
        });
      }

      const startReject = root.querySelector('[data-admin-start-reject]');
      if (startReject) {
        startReject.addEventListener('click', () => {
          adminLocal.rejecting = true;
          rerenderAll();
        });
      }

      const cancelReject = root.querySelector('[data-admin-cancel-reject]');
      if (cancelReject) {
        cancelReject.addEventListener('click', () => {
          adminLocal.rejecting = false;
          adminLocal.reason = '';
          rerenderAll();
        });
      }

      const reasonTa = root.querySelector('#reject-reason');
      if (reasonTa) {
        reasonTa.addEventListener('input', (e) => {
          adminLocal.reason = e.target.value;
        });
      }

      const confirmReject = root.querySelector('[data-admin-confirm-reject]');
      if (confirmReject) {
        confirmReject.addEventListener('click', () => {
          const reason = adminLocal.reason.trim();
          adminLocal.rejecting = false;
          adminLocal.reason = '';
          handlers.onDecision(selected, 'reject', reason);
        });
      }
    }
  } else if (view === 'arsip') {
    root.querySelectorAll('[data-archive-print]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const repId = Number(btn.getAttribute('data-archive-print'));
        const r = state.allReports.find((item) => item.id_laporan === repId);
        const c = state.claims.find((cl) => cl.id_laporan === repId && cl.status === 'Disetujui');
        if (r && c && !printHandover(r, c, state.session.nama)) {
          handlers.onNotify('Pop-up diblokir browser. Izinkan pop-up untuk mencetak.', 'err');
        }
      });
    });
  } else {
    const tabMap = {
      log: 'moderasi',
      statistik: 'rekap',
      kategori: 'kategori',
      pelapor: 'pelapor',
    };
    const embeddedTab = tabMap[view];
    if (embeddedTab) {
      bindEmbeddedAdminTab(embeddedTab, root, state, handlers, rerenderAll);
    }
  }
}
