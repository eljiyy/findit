// Component Board (Interaction Library)

import { icons } from '../icons.js';
import { matchCategoryGroups, matchLocation } from '../state.js';
import {
  bindItemCards,
  renderCaseStatusBadge,
  renderEmptyState,
  renderFilterBar,
  renderItemCard,
  renderSkeletonCard,
  renderStatusTracker,
  renderTipeBadge,
  renderTopProgressBar,
  renderVerifBadge,
  updateTopProgressBar,
} from '../ui.js';
import { renderStatusTabs } from './navbar.js';

const boardState = {
  demoLoading: false,
  demoTab: 'hilang',
  location: 'kantin',
  groups: [],
  query: '',
};

function renderSection(index, title, caption, bodyHtml) {
  return `
    <section class="board-section">
      <header class="board-section__aside flex-col gap-2">
        <p class="meta-mono">${index}</p>
        <h2 class="font-display text-2xl font-bold tracking-editorial text-ink">${title}</h2>
        <p class="text-sm leading-6 text-muted" style="max-width:20rem;">${caption}</p>
      </header>
      <div class="board-section__body min-w-0">${bodyHtml}</div>
    </section>
  `;
}

export function renderComponentBoard(state) {
  const reports = state.allReports || [];
  const featured = reports.find((r) => r.kode_laporan === 'FND-014') || reports[0];
  const second = reports.find((r) => r.tipe === 'Ditemukan' && r.id_laporan !== featured?.id_laporan);

  const demoMatches = reports.filter(
    (r) =>
      matchLocation(r, boardState.location) &&
      matchCategoryGroups(r, boardState.groups) &&
      (!boardState.query.trim() ||
        `${r.kode_laporan} ${r.nama_barang} ${r.lokasi}`
          .toLowerCase()
          .includes(boardState.query.trim().toLowerCase()))
  ).length;

  const buttonStates = ['default', 'hover', 'active', 'focus', 'disabled']
    .map(
      (st) => `
      <div class="flex-col items-start gap-2">
        <button
          type="button"
          tabindex="-1"
          ${st === 'default' || st === 'disabled' ? '' : `data-state="${st}"`}
          ${st === 'disabled' ? 'disabled' : ''}
          class="primary-btn px-4 text-sm"
        >
          ${icons.plus('icon-16')}
          <span>Lapor Barang</span>
        </button>
        <span class="meta-mono">${st}</span>
      </div>
    `
    )
    .join('');

  const sec01 = `
    <div class="flex-col gap-10">
      <div class="rounded-xl border-all overflow-hidden" style="position:relative;">
        ${renderTopProgressBar(boardState.demoLoading, false)}
        <div class="flex flex-wrap items-center justify-between gap-4 px-6 py-5">
          <span class="font-display text-xl font-extrabold tracking-hero">FindIt</span>
          ${renderStatusTabs({
            value: boardState.demoTab,
            counts: { semua: 14, hilang: 6, ditemukan: 6 },
            scope: 'board',
          })}
          <button type="button" data-board-sim-load class="secondary-btn px-4 text-sm" ${boardState.demoLoading ? 'disabled' : ''}>
            ${boardState.demoLoading ? 'Memuat…' : 'Simulasikan loading'}
          </button>
        </div>
      </div>

      <div class="flex-col gap-4">
        <p class="meta-mono uppercase-track">Tombol utama · Default / Hover / Active / Focus / Disabled</p>
        <div class="flex flex-wrap items-start gap-6">${buttonStates}</div>
      </div>
    </div>
  `;

  const hasDemoFilter = Boolean(boardState.location || boardState.groups.length || boardState.query);
  const sec02 = `
    <div class="flex-col gap-4">
      <div class="rounded-xl border-all p-4">
        ${renderFilterBar({
          idPrefix: 'board',
          location: boardState.location,
          groups: boardState.groups,
          query: boardState.query,
          hasFilter: hasDemoFilter,
        })}
      </div>
      <p class="meta-mono" aria-live="polite" data-board-match-count>
        ${demoMatches} laporan cocok dengan filter demo
      </p>
    </div>
  `;

  const sec03 = `
    <div class="grid-board-cards">
      <div class="flex-col gap-4">
        <p class="meta-mono uppercase-track">Terisi</p>
        ${featured ? renderItemCard(featured, false) : ''}
        ${second ? renderItemCard(second, false) : ''}
      </div>
      <div class="flex-col gap-4">
        <p class="meta-mono uppercase-track">Skeleton shimmer</p>
        ${renderSkeletonCard(false)}
        ${renderSkeletonCard(false)}
      </div>
      <div class="flex-col gap-4">
        <p class="meta-mono uppercase-track">Kosong</p>
        ${renderEmptyState({ compact: true, showReset: true, showReport: false })}
      </div>
    </div>
  `;

  const sec04 = `
    <div class="flex-col gap-6">
      <div class="flex flex-wrap gap-2">
        ${renderTipeBadge('Hilang')}
        ${renderTipeBadge('Ditemukan')}
      </div>
      <div class="flex flex-wrap gap-2">
        ${renderCaseStatusBadge('Aktif')}
        ${renderCaseStatusBadge('Cocok/Ditemukan')}
        ${renderCaseStatusBadge('Dikembalikan')}
        ${renderCaseStatusBadge('Ditutup')}
      </div>
      <div class="flex flex-wrap gap-2">
        ${renderVerifBadge('Menunggu')}
        ${renderVerifBadge('Valid')}
        ${renderVerifBadge('Tidak Valid')}
      </div>
    </div>
  `;

  const sec05 = `
    <div class="flex-col gap-10">
      ${[1, 2, 3]
        .map(
          (n) => `
        <div class="flex-col gap-4">
          <p class="meta-mono uppercase-track">${n} dari 3 langkah selesai</p>
          <div style="max-width:36rem;">
            ${renderStatusTracker(n, `Contoh tracker ${n} langkah selesai`)}
          </div>
        </div>
      `
        )
        .join('')}
      ${
        featured
          ? `<button type="button" data-board-open-featured="${featured.id_laporan}" class="secondary-btn w-fit px-5 text-sm">
              Buka drawer klaim #${featured.kode_laporan}
            </button>`
          : ''
      }
    </div>
  `;

  return `
    <div class="page-container" data-board-root>
      <section class="flex-col gap-4 py-12">
        <button type="button" data-board-back class="text-link-plain w-fit">
          ${icons.arrowLeft('icon-16')}
          <span>Kembali ke feed</span>
        </button>
        <p class="meta-mono uppercase-wide">FindIt · Interaction library</p>
        <h1 class="font-display font-extrabold tracking-hero text-ink" style="font-size:clamp(3rem, 5vw, 4rem);line-height:0.95;">
          Component board.
        </h1>
      </section>

      ${renderSection('01', 'Navigasi & smart loading', 'Progress 2px di tepi atas, tab status, dan tombol lapor dengan empat state.', sec01)}
      ${renderSection('02', 'Filter & live search', 'Chip lokasi kampus, dropdown kategori, dan pencarian instan dengan tombol hapus.', sec02)}
      ${renderSection('03', 'Status feed', 'Kartu terisi, skeleton shimmer saat transisi filter, dan empty state berdampingan.', sec03)}
      ${renderSection('04', 'Badge status', 'Hijau untuk ditemukan/selesai, amber untuk menunggu, merah lembut untuk hilang.', sec04)}
      ${renderSection('05', 'Tracker klaim', 'Diajukan → Verifikasi Bukti → Serah Terima. Buka drawer untuk mencoba alur lengkap.', sec05)}
    </div>
  `;
}

export function bindComponentBoard(container, state, handlers) {
  const root = container.querySelector('[data-board-root]');
  if (!root) return;

  const rerender = () => {
    const activeId = document.activeElement?.id;
    const selStart = document.activeElement?.selectionStart;
    container.innerHTML = renderComponentBoard(state);
    bindComponentBoard(container, state, handlers);
    if (activeId === 'board-search') {
      const el = container.querySelector('#board-search');
      if (el) {
        el.focus();
        if (typeof selStart === 'number') el.setSelectionRange(selStart, selStart);
      }
    }
  };

  const backBtn = root.querySelector('[data-board-back]');
  if (backBtn) backBtn.addEventListener('click', () => handlers.onBack());

  root.querySelectorAll('[data-status-tab][data-scope="board"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      boardState.demoTab = btn.getAttribute('data-status-tab');
      rerender();
    });
  });

  const simBtn = root.querySelector('[data-board-sim-load]');
  if (simBtn) {
    simBtn.addEventListener('click', () => {
      boardState.demoLoading = true;
      const demoProgress = root.querySelector('[data-top-progress="demo"]');
      updateTopProgressBar(demoProgress, true);
      simBtn.disabled = true;
      simBtn.textContent = 'Memuat…';
      window.setTimeout(() => {
        boardState.demoLoading = false;
        updateTopProgressBar(demoProgress, false);
        simBtn.disabled = false;
        simBtn.textContent = 'Simulasikan loading';
      }, 1600);
    });
  }

  const searchInput = root.querySelector('#board-search');
  const clearBtn = root.querySelector('[data-search-clear="board-search"]');
  const matchCountEl = root.querySelector('[data-board-match-count]');

  const updateDemoMatchCount = () => {
    const reports = state.allReports || [];
    const count = reports.filter(
      (r) =>
        matchLocation(r, boardState.location) &&
        matchCategoryGroups(r, boardState.groups) &&
        (!boardState.query.trim() ||
          `${r.kode_laporan} ${r.nama_barang} ${r.lokasi}`
            .toLowerCase()
            .includes(boardState.query.trim().toLowerCase()))
    ).length;
    if (matchCountEl) matchCountEl.textContent = `${count} laporan cocok dengan filter demo`;
  };

  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      boardState.query = e.target.value;
      if (clearBtn) clearBtn.style.display = boardState.query ? 'inline-flex' : 'none';
      updateDemoMatchCount();
    });
    searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && boardState.query) {
        boardState.query = '';
        rerender();
      }
    });
  }

  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      boardState.query = '';
      rerender();
    });
  }

  root.querySelectorAll('[data-loc-chip][data-scope="board"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.getAttribute('data-loc-chip');
      boardState.location = boardState.location === key ? '' : key;
      rerender();
    });
  });

  root.querySelectorAll('[data-cat-chip][data-scope="board"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.getAttribute('data-cat-chip');
      boardState.groups = boardState.groups.includes(key)
        ? boardState.groups.filter((k) => k !== key)
        : [...boardState.groups, key];
      rerender();
    });
  });

  const resetBtn = root.querySelector('[data-filter-reset="board"]');
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      boardState.location = '';
      boardState.groups = [];
      boardState.query = '';
      rerender();
    });
  }

  bindItemCards(root, (id) => handlers.onInspect(id));

  const openFeatBtn = root.querySelector('[data-board-open-featured]');
  if (openFeatBtn) {
    openFeatBtn.addEventListener('click', () => {
      const id = Number(openFeatBtn.getAttribute('data-board-open-featured'));
      if (id) handlers.onInspect(id);
    });
  }
}
