// Compact bottom floating active-claim bar for signed-in students
// Only renders when the student has active pending claims; clicking opens Laporan Saya -> Klaim Saya.

import { icons } from '../icons.js';
import { escHtml } from '../printDocs.js';
import { formatRelativeTimeID } from '../state.js';

export function claimProgress(claim, report) {
  if (claim.status === 'Ditolak') {
    return { completed: 1, label: 'Tidak Valid', tone: 'badge-rose' };
  }
  if (claim.status === 'Disetujui' || report?.status === 'Dikembalikan') {
    return { completed: 3, label: 'Valid · Diserahkan', tone: 'badge-green' };
  }
  if (report?.status === 'Cocok/Ditemukan') {
    return { completed: 2, label: 'Menunggu Serah Terima', tone: 'badge-status--cocok' };
  }
  return { completed: 1, label: 'Menunggu Verifikasi', tone: 'badge-amber' };
}

export function renderClaimStatusBar(state) {
  const { session, claims, allReports, activePage } = state;
  if (session?.role !== 'mahasiswa') return '';
  if (activePage !== 'discovery' && activePage !== 'daftar') return '';

  const activeClaims = (claims || []).filter(
    (c) => c.nim === session.nim && (c.status || 'Menunggu') === 'Menunggu'
  );
  if (activeClaims.length === 0) return '';

  const byId = new Map((allReports || []).map((r) => [r.id_laporan, r]));
  const latest = activeClaims[0];
  const latestReport = byId.get(latest.id_laporan);
  const progress = claimProgress(latest, latestReport);

  return `
    <aside aria-label="Status klaim aktif saya" class="claim-status-bar no-print">
      <button type="button" data-claim-bar-jump class="claim-status-bar__summary claim-status-bar__jump">
        <div class="min-w-0 flex-1 text-left">
          <p class="meta-mono truncate">
            Klaim Aktif · <span class="text-ink">${escHtml(latest.kode)}</span> · ${escHtml(formatRelativeTimeID(latest.diajukan))}
          </p>
          <p class="truncate text-sm font-semibold text-ink">
            ${escHtml(latestReport?.nama_barang ?? 'Barang yang diklaim')}
          </p>
        </div>
        <span class="badge-status hidden-xs shrink-0 ${progress.tone}">
          ${escHtml(progress.label)}
        </span>
        <span class="secondary-btn ml-auto shrink-0 px-3 text-xs claim-status-bar__cta">
          <span>Klaim Saya (${activeClaims.length})</span>
          ${icons.arrowRight('icon-14')}
        </span>
      </button>
    </aside>
  `;
}

export function bindClaimStatusBar(container, _state, handlers) {
  const jumpBtn = container.querySelector('[data-claim-bar-jump]');
  if (jumpBtn) {
    jumpBtn.addEventListener('click', () => handlers.onOpenMyClaims?.());
  }
}
