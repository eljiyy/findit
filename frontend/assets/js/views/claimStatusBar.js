// Fixed bottom floating claim status bar for signed-in students

import { icons } from '../icons.js';
import { escHtml, printClaimProof } from '../printDocs.js';
import { formatDateTimeShortID, formatRelativeTimeID } from '../state.js';
import { renderStatusTracker } from '../ui.js';

export function claimProgress(claim, report) {
  if (claim.status === 'Ditolak') {
    return { completed: 1, label: 'Klaim ditolak Pos Keamanan', tone: 'badge-rose' };
  }
  if (claim.status === 'Disetujui' || report?.status === 'Dikembalikan') {
    return { completed: 3, label: 'Selesai · Barang sudah diserahkan', tone: 'badge-green' };
  }
  if (report?.status === 'Cocok/Ditemukan') {
    return { completed: 2, label: 'Siap serah terima di Pos', tone: 'badge-amber' };
  }
  return { completed: 1, label: 'Menunggu Verifikasi Pos Keamanan', tone: 'badge-amber' };
}

export function renderClaimStatusBar(state) {
  const { session, claims, allReports, claimsExpanded, activePage } = state;
  if (session?.role !== 'mahasiswa') return '';
  if (activePage !== 'discovery' && activePage !== 'daftar') return '';

  const myClaims = claims.filter((c) => c.nim === session.nim);
  if (myClaims.length === 0) return '';

  const byId = new Map(allReports.map((r) => [r.id_laporan, r]));
  const active = myClaims.find((c) => (c.status || 'Menunggu') === 'Menunggu') || myClaims[0];
  const activeReport = byId.get(active.id_laporan);
  const progress = claimProgress(active, activeReport);

  const listHtml = claimsExpanded
    ? `
      <div id="claim-list" class="claim-status-bar__list-wrap border-b">
        <ul class="divide-y">
          ${myClaims
            .map((c) => {
              const r = byId.get(c.id_laporan);
              const p = claimProgress(c, r);
              return `
                <li class="claim-status-bar__item">
                  <div class="min-w-0">
                    <p class="meta-mono">
                      <span class="text-ink">${escHtml(c.kode)}</span> · #${escHtml(r?.kode_laporan ?? '-')}
                    </p>
                    <p class="truncate text-sm font-semibold text-ink">${escHtml(r?.nama_barang ?? 'Laporan dihapus')}</p>
                    <div class="status-log-meta mt-1">
                      <span>Diajukan: ${escHtml(formatDateTimeShortID(c.diajukan))}</span>
                      ${
                        c.diputuskan
                          ? `<span>·</span><span>${c.status === 'Ditolak' ? 'Ditolak' : 'Disetujui'}: ${escHtml(formatDateTimeShortID(c.diputuskan))}</span>`
                          : `<span>·</span><span>${escHtml(formatRelativeTimeID(c.diajukan))}</span>`
                      }
                    </div>
                  </div>
                  ${renderStatusTracker(p.completed, `Status ${c.kode}`, true)}
                  ${
                    r
                      ? `<div class="flex items-center gap-4">
                          <button type="button" data-claim-bar-print="${c.id_klaim}" class="text-link-btn text-xs">
                            Cetak PDF
                          </button>
                          <button type="button" data-claim-bar-open="${r.id_laporan}" class="text-link-btn">
                            Buka detail
                          </button>
                        </div>`
                      : ''
                  }
                  ${
                    c.status === 'Ditolak'
                      ? `<div class="claim-status-bar__note">
                          <div class="rejection-note-box" role="note">
                            ${icons.alertCircle('icon-16 shrink-0')}
                            <div class="min-w-0">
                              <span class="rejection-note-box__title">Catatan Penolakan Pos Keamanan:</span>
                              <span>${escHtml(c.catatan || 'Bukti verifikasi belum sesuai dengan data fisik barang di Pos Keamanan.')}</span>
                            </div>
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
    `
    : '';

  return `
    <aside aria-label="Status klaim saya" class="claim-status-bar no-print">
      ${listHtml}
      <div class="claim-status-bar__summary">
        <div class="min-w-0 flex-1">
          <p class="meta-mono truncate">
            Klaim · <span class="text-ink">${escHtml(active.kode)}</span> · ${escHtml(
              active.diputuskan
                ? `${active.status === 'Ditolak' ? 'Ditolak' : 'Diputuskan'} ${formatRelativeTimeID(active.diputuskan)}`
                : formatRelativeTimeID(active.diajukan)
            )}
          </p>
          <p class="truncate text-sm font-semibold text-ink">
            ${escHtml(activeReport?.nama_barang ?? '-')}
          </p>
          ${
            active.status === 'Ditolak' && active.catatan
              ? `<p class="truncate text-xs text-rose">Alasan: ${escHtml(active.catatan)}</p>`
              : ''
          }
        </div>
        <span class="badge-status hidden-xs shrink-0 ${progress.tone}" style="padding:0.3125rem 0.625rem;">
          ${escHtml(progress.label)}
        </span>
        <button
          type="button"
          data-claim-bar-toggle
          aria-expanded="${claimsExpanded ? 'true' : 'false'}"
          ${claimsExpanded ? 'aria-controls="claim-list"' : ''}
          class="secondary-btn ml-auto shrink-0 px-3 text-xs"
        >
          <span>Klaim (${myClaims.length})</span>
          <span style="display:inline-flex;transition:transform 200ms ease;transform:${claimsExpanded ? 'rotate(0deg)' : 'rotate(180deg)'};">
            ${icons.chevronDown('icon-14')}
          </span>
        </button>
      </div>
    </aside>
  `;
}

export function bindClaimStatusBar(container, state, handlers) {
  const toggle = container.querySelector('[data-claim-bar-toggle]');
  if (toggle) toggle.addEventListener('click', () => handlers.onToggle());

  container.querySelectorAll('[data-claim-bar-open]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = Number(btn.getAttribute('data-claim-bar-open'));
      if (id) handlers.onOpenReport(id);
    });
  });

  container.querySelectorAll('[data-claim-bar-print]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const claimId = Number(btn.getAttribute('data-claim-bar-print'));
      const claim = state.claims.find((c) => c.id_klaim === claimId);
      const report = claim ? state.allReports.find((r) => r.id_laporan === claim.id_laporan) : null;
      if (claim && report) {
        const p = claimProgress(claim, report);
        if (!printClaimProof(report, claim, p.completed)) {
          handlers.onNotify('Pop-up diblokir browser. Izinkan pop-up untuk mengekspor PDF.', 'err');
        }
      }
    });
  });
}
