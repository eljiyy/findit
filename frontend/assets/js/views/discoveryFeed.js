// Asymmetric 30/70 Discovery Feed with sticky filter rail & staggered bento cards

import { icons } from '../icons.js';
import {
  bindItemCards,
  renderCategoryToggles,
  renderEmptyState,
  renderItemCard,
  renderLocationChips,
  renderSearchField,
  renderSkeletonCard,
} from '../ui.js';

const TAB_TITLE = {
  semua: 'Live feed',
  hilang: 'Barang hilang',
  ditemukan: 'Barang temuan',
  selesai: 'Kasus selesai',
};

/** Urgent active lost items break out to full width; others flow into staggered 2-column pairs. */
function buildBlocks(reports) {
  const wideIds = new Set(
    reports
      .filter((r) => r.tipe === 'Hilang' && r.status === 'Aktif')
      .slice(0, 2)
      .map((r) => r.id_laporan)
  );
  const blocks = [];
  for (const item of reports) {
    if (wideIds.has(item.id_laporan)) {
      blocks.push({ kind: 'wide', item });
      continue;
    }
    const last = blocks[blocks.length - 1];
    if (last && last.kind === 'pair') last.items.push(item);
    else blocks.push({ kind: 'pair', items: [item] });
  }
  return blocks;
}

function renderResultsHtml(reports, isLoading) {
  if (isLoading) {
    return `
      <div class="feed-stack">
        ${renderSkeletonCard(true)}
        <div class="grid-2-lg" style="gap:1.5rem;">
          ${renderSkeletonCard(false)}
          <div class="feed-pair-col--offset">
            ${renderSkeletonCard(false)}
          </div>
        </div>
      </div>
    `;
  }

  if (reports.length === 0) {
    return renderEmptyState({ showReset: true, showReport: true });
  }

  const blocks = buildBlocks(reports);
  const html = blocks
    .map((b) => {
      if (b.kind === 'wide') {
        return `<div class="feed-wide-wrap">${renderItemCard(b.item, true)}</div>`;
      }
      const left = b.items.filter((_, i) => i % 2 === 0);
      const right = b.items.filter((_, i) => i % 2 === 1);
      return `
        <div>
          <div class="feed-pair-mobile">
            ${b.items.map((item) => renderItemCard(item, false)).join('')}
          </div>
          <div class="feed-pair-desktop">
            <div class="feed-pair-col">
              ${left.map((item) => renderItemCard(item, false)).join('')}
            </div>
            <div class="feed-pair-col feed-pair-col--offset">
              ${right.map((item) => renderItemCard(item, false)).join('')}
            </div>
          </div>
        </div>
      `;
    })
    .join('');

  return `<div class="feed-stack">${html}</div>`;
}

export function renderDiscoveryFeed(state) {
  const {
    allReports,
    filteredReports,
    isFiltering,
    statusTab,
    locationKey,
    categoryGroups,
    searchQuery,
    session,
    claims,
  } = state;

  const hasFilter = Boolean(locationKey || categoryGroups.length || searchQuery.trim());
  const totalAktif = allReports.filter((r) => r.status === 'Aktif').length;
  const totalKembali = allReports.filter((r) => r.status === 'Dikembalikan').length;
  const myClaimsCount =
    session?.role === 'mahasiswa' ? claims.filter((c) => c.nim === session.nim).length : 0;
  const bottomInset = session?.role === 'mahasiswa' && myClaimsCount > 0;

  return `
    <div class="page-container ${bottomInset ? 'feed-wrap--bottom-inset' : ''}" data-discovery-root>
      <div class="feed-grid">
        <aside aria-label="Filter laporan" class="filter-rail">
          <div class="flex-col gap-3">
            <p class="meta-mono uppercase-wide">PRO-13 · Polibatam</p>
            <h1 class="feed-hero-title" data-feed-title>${TAB_TITLE[statusTab] || 'Live feed'}.</h1>
            <p class="meta-mono" data-feed-stats>
              <span class="text-ink">${totalAktif}</span> aktif ·
              <span class="text-ink">${totalKembali}</span> kembali ke pemilik
            </p>
          </div>

          <div>
            <p class="meta-mono rail-label">Cari</p>
            ${renderSearchField('feed-search', searchQuery)}
          </div>

          <div>
            <p class="meta-mono rail-label">Lokasi kampus</p>
            <div data-feed-locations>
              ${renderLocationChips(locationKey, 'feed')}
            </div>
          </div>

          <div>
            <p class="meta-mono rail-label">Kategori</p>
            <div data-feed-categories>
              ${renderCategoryToggles(categoryGroups, 'feed')}
            </div>
          </div>

          <div class="flex flex-wrap items-center border-t pt-6" style="gap:0.5rem 1.5rem;" data-feed-actions>
            ${
              hasFilter
                ? `<button type="button" data-reset-filters class="text-link-btn">Reset filter</button>`
                : ''
            }
            <button type="button" data-open-board class="text-link-plain">
              <span>Component board</span>
              ${icons.arrowRight('icon-16')}
            </button>
          </div>
        </aside>

        <section aria-label="Hasil laporan" aria-busy="${isFiltering ? 'true' : 'false'}" class="grid-items" data-feed-section>
          <p class="sr-only" aria-live="polite" data-feed-sr-status>
            ${isFiltering ? 'Memuat hasil…' : `${filteredReports.length} laporan ditampilkan`}
          </p>
          <p class="meta-mono mb-6" aria-hidden="true" data-feed-count>
            ${isFiltering ? 'Menyaring…' : `${filteredReports.length} hasil`}
          </p>
          <div data-feed-results>
            ${renderResultsHtml(filteredReports, isFiltering)}
          </div>
        </section>
      </div>
    </div>
  `;
}

export function bindDiscoveryFeed(container, state, handlers) {
  const searchInput = container.querySelector('#feed-search');
  const clearBtn = container.querySelector('[data-search-clear="feed-search"]');

  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      const val = e.target.value;
      if (clearBtn) clearBtn.style.display = val ? 'inline-flex' : 'none';
      handlers.onSearchChange(val);
    });
    searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && e.target.value) {
        e.target.value = '';
        if (clearBtn) clearBtn.style.display = 'none';
        handlers.onSearchChange('');
      }
    });
  }

  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      if (searchInput) {
        searchInput.value = '';
        searchInput.focus();
      }
      clearBtn.style.display = 'none';
      handlers.onSearchChange('');
    });
  }

  bindDiscoveryDynamicControls(container, handlers);
}

function bindDiscoveryDynamicControls(container, handlers) {
  container.querySelectorAll('[data-loc-chip][data-scope="feed"]').forEach((btn) => {
    btn.addEventListener('click', () => handlers.onLocationToggle(btn.getAttribute('data-loc-chip')));
  });

  container.querySelectorAll('[data-cat-chip][data-scope="feed"]').forEach((btn) => {
    btn.addEventListener('click', () => handlers.onCategoryToggle(btn.getAttribute('data-cat-chip')));
  });

  const resetBtn = container.querySelector('[data-reset-filters]');
  if (resetBtn) resetBtn.addEventListener('click', () => handlers.onResetFilters());

  const boardBtn = container.querySelector('[data-open-board]');
  if (boardBtn) boardBtn.addEventListener('click', () => handlers.onOpenBoard());

  const resultsBox = container.querySelector('[data-feed-results]');
  if (resultsBox) {
    bindItemCards(resultsBox, (id) => handlers.onInspect(id));
    const emptyReset = resultsBox.querySelector('[data-empty-reset]');
    if (emptyReset) emptyReset.addEventListener('click', () => handlers.onResetFilters());
    const emptyReport = resultsBox.querySelector('[data-empty-report]');
    if (emptyReport) emptyReport.addEventListener('click', () => handlers.onOpenReport());
  }
}

/**
 * Patches dynamic parts of DiscoveryFeed without destroying #feed-search focus.
 */
export function patchDiscoveryFeed(container, state, handlers) {
  const root = container.querySelector('[data-discovery-root]');
  if (!root) return false;

  const {
    allReports,
    filteredReports,
    isFiltering,
    statusTab,
    locationKey,
    categoryGroups,
    searchQuery,
    session,
    claims,
  } = state;

  const myClaimsCount =
    session?.role === 'mahasiswa' ? claims.filter((c) => c.nim === session.nim).length : 0;
  const bottomInset = session?.role === 'mahasiswa' && myClaimsCount > 0;
  root.classList.toggle('feed-wrap--bottom-inset', bottomInset);

  const titleEl = root.querySelector('[data-feed-title]');
  if (titleEl) titleEl.textContent = `${TAB_TITLE[statusTab] || 'Live feed'}.`;

  const statsEl = root.querySelector('[data-feed-stats]');
  if (statsEl) {
    const totalAktif = allReports.filter((r) => r.status === 'Aktif').length;
    const totalKembali = allReports.filter((r) => r.status === 'Dikembalikan').length;
    statsEl.innerHTML = `<span class="text-ink">${totalAktif}</span> aktif · <span class="text-ink">${totalKembali}</span> kembali ke pemilik`;
  }

  const searchInput = root.querySelector('#feed-search');
  const clearBtn = root.querySelector('[data-search-clear="feed-search"]');
  if (searchInput && document.activeElement !== searchInput && searchInput.value !== searchQuery) {
    searchInput.value = searchQuery;
  }
  if (clearBtn) clearBtn.style.display = searchQuery ? 'inline-flex' : 'none';

  const locWrap = root.querySelector('[data-feed-locations]');
  if (locWrap) locWrap.innerHTML = renderLocationChips(locationKey, 'feed');

  const catWrap = root.querySelector('[data-feed-categories]');
  if (catWrap) catWrap.innerHTML = renderCategoryToggles(categoryGroups, 'feed');

  const actionsWrap = root.querySelector('[data-feed-actions]');
  if (actionsWrap) {
    const hasFilter = Boolean(locationKey || categoryGroups.length || searchQuery.trim());
    actionsWrap.innerHTML = `
      ${hasFilter ? `<button type="button" data-reset-filters class="text-link-btn">Reset filter</button>` : ''}
      <button type="button" data-open-board class="text-link-plain">
        <span>Component board</span>
        ${icons.arrowRight('icon-16')}
      </button>
    `;
  }

  const section = root.querySelector('[data-feed-section]');
  if (section) section.setAttribute('aria-busy', isFiltering ? 'true' : 'false');

  const srStatus = root.querySelector('[data-feed-sr-status]');
  if (srStatus) srStatus.textContent = isFiltering ? 'Memuat hasil…' : `${filteredReports.length} laporan ditampilkan`;

  const countEl = root.querySelector('[data-feed-count]');
  if (countEl) countEl.textContent = isFiltering ? 'Menyaring…' : `${filteredReports.length} hasil`;

  const resultsWrap = root.querySelector('[data-feed-results]');
  if (resultsWrap) resultsWrap.innerHTML = renderResultsHtml(filteredReports, isFiltering);

  bindDiscoveryDynamicControls(root, handlers);
  return true;
}
