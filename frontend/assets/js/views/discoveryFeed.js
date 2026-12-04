// Structured Discovery Feed: Contained Filter Katalog Box + Slide-Over Drawer (<1024px) + Uniform Card Grid

import { icons } from '../icons.js';
import { escHtml } from '../printDocs.js';
import { matchLocation } from '../state.js';
import {
  CATEGORY_GROUPS,
  LOCATION_CHIPS,
  bindItemCards,
  renderCategoryToggles,
  renderEmptyState,
  renderItemCard,
  renderLocationChips,
  renderSearchField,
  renderSkeletonCard,
  renderStatusFilterChips,
} from '../ui.js';

const TAB_TITLE = {
  semua: 'Semua Laporan',
  hilang: 'Barang Hilang',
  ditemukan: 'Barang Temuan',
  selesai: 'Kasus Selesai',
};

let filterDrawerOpen = false;
let filterEscHandler = null;

function renderFilterPanelContent({ scope, searchId, searchQuery, locationKey, categoryGroups, statusFilter, hasFilter, isDrawer = false }) {
  return `
    <div class="filter-panel-card ${isDrawer ? 'filter-panel-card--drawer' : ''}">
      <div class="filter-panel-card__head">
        <div class="flex items-center gap-2">
          ${icons.slidersHorizontal('icon-14 text-ink')}
          <h2 class="filter-panel-card__title">Filter Katalog</h2>
        </div>
        <div class="flex items-center gap-2">
          ${
            hasFilter
              ? `<button type="button" data-reset-filters class="filter-panel-reset">Reset</button>`
              : ''
          }
          ${
            isDrawer
              ? `<button type="button" data-filter-drawer-close class="icon-btn" aria-label="Tutup panel filter">${icons.x('icon-16')}</button>`
              : ''
          }
        </div>
      </div>

      <div class="filter-panel-section">
        <p class="filter-panel-label">Cari Barang / Kode</p>
        ${renderSearchField(searchId, searchQuery)}
      </div>

      <div class="filter-panel-section">
        <p class="filter-panel-label">Lokasi Kampus</p>
        <div data-feed-locations="${scope}">
          ${renderLocationChips(locationKey, scope)}
        </div>
      </div>

      <div class="filter-panel-section">
        <p class="filter-panel-label">Kategori Barang</p>
        <div data-feed-categories="${scope}">
          ${renderCategoryToggles(categoryGroups, scope)}
        </div>
      </div>

      <div class="filter-panel-section filter-panel-section--last">
        <p class="filter-panel-label">Status Laporan</p>
        <div data-feed-statuses="${scope}">
          ${renderStatusFilterChips(statusFilter, scope)}
        </div>
      </div>

      ${
        isDrawer
          ? `<div class="filter-drawer-foot">
              <button type="button" data-filter-drawer-apply class="primary-btn w-full text-sm">
                Terapkan Filter
              </button>
            </div>`
          : ''
      }
    </div>
  `;
}

function renderActiveFilterSummary({ locationKey, categoryGroups, statusFilter, searchQuery }) {
  const chips = [];
  if (searchQuery.trim()) {
    chips.push(`
      <button type="button" data-clear-active-search class="active-filter-pill" title="Hapus pencarian">
        <span>"${escHtml(searchQuery.trim())}"</span>
        ${icons.x('icon-12')}
      </button>
    `);
  }
  if (statusFilter) {
    chips.push(`
      <button type="button" data-clear-active-status class="active-filter-pill" title="Hapus filter status">
        <span>${escHtml(statusFilter)}</span>
        ${icons.x('icon-12')}
      </button>
    `);
  }
  if (locationKey) {
    const locObj = LOCATION_CHIPS.find((c) => c.key === locationKey);
    if (locObj) {
      chips.push(`
        <button type="button" data-clear-active-loc="${locObj.key}" class="active-filter-pill" title="Hapus filter lokasi">
          <span>${escHtml(locObj.label)}</span>
          ${icons.x('icon-12')}
        </button>
      `);
    }
  }
  categoryGroups.forEach((key) => {
    const catObj = CATEGORY_GROUPS.find((g) => g.key === key);
    if (catObj) {
      chips.push(`
        <button type="button" data-clear-active-cat="${catObj.key}" class="active-filter-pill" title="Hapus filter kategori">
          <span>${escHtml(catObj.label)}</span>
          ${icons.x('icon-12')}
        </button>
      `);
    }
  });
  return chips.length ? `<div class="catalog-active-chips">${chips.join('')}</div>` : '';
}

function renderMetricStrip(allReports, statusTab, statusFilter) {
  const totalAll = allReports.length;
  const hilangAktif = allReports.filter((r) => r.tipe === 'Hilang' && r.status === 'Aktif').length;
  const temuanAktif = allReports.filter((r) => r.tipe === 'Ditemukan' && r.status === 'Aktif').length;
  const kembali = allReports.filter((r) => r.status === 'Dikembalikan').length;

  const cards = [
    {
      key: 'semua',
      label: 'Total Laporan',
      value: totalAll,
      caption: 'Semua catatan kampus',
      tone: 'metric-dot--ink',
      active: statusTab === 'semua' && !statusFilter,
    },
    {
      key: 'hilang-aktif',
      label: 'Hilang Aktif',
      value: hilangAktif,
      caption: 'Sedang dicari',
      tone: 'metric-dot--rose',
      active: statusTab === 'hilang' && statusFilter === 'Aktif',
    },
    {
      key: 'temuan-aktif',
      label: 'Temuan Aktif',
      value: temuanAktif,
      caption: 'Siap diklaim',
      tone: 'metric-dot--clay',
      active: statusTab === 'ditemukan' && statusFilter === 'Aktif',
    },
    {
      key: 'kembali',
      label: 'Berhasil Kembali',
      value: kembali,
      caption: 'Sudah diserahkan',
      tone: 'metric-dot--emerald',
      active: statusFilter === 'Dikembalikan',
    },
  ];

  return cards
    .map(
      (c) => `
      <button
        type="button"
        data-metric-shortcut="${c.key}"
        aria-pressed="${c.active ? 'true' : 'false'}"
        class="metric-strip__card ${c.active ? 'is-active' : ''}"
      >
        <span class="metric-strip__top">
          <span class="metric-dot ${c.tone}" aria-hidden="true"></span>
          <span class="metric-strip__label">${c.label}</span>
        </span>
        <strong class="metric-strip__val font-mono-id">${c.value}</strong>
        <span class="metric-strip__caption">${c.caption}</span>
      </button>
    `
    )
    .join('');
}

function renderPopularLocationsStrip(allReports, activeLocKey) {
  return `
    <div class="popular-locs-bar" role="group" aria-label="Lokasi terbanyak">
      <span class="popular-locs-bar__label">Lokasi Terbanyak:</span>
      <div class="popular-locs-bar__pills">
        ${LOCATION_CHIPS.map((loc) => {
          const count = allReports.filter((r) => matchLocation(r, loc.key)).length;
          const active = activeLocKey === loc.key;
          return `
            <button
              type="button"
              data-popular-loc="${loc.key}"
              aria-pressed="${active ? 'true' : 'false'}"
              class="popular-loc-pill ${active ? 'is-active' : ''}"
            >
              <span>${loc.label}</span>
              <span class="font-mono-id popular-loc-pill__count">${count}</span>
            </button>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

function renderResultsHtml(reports, isLoading, session) {
  if (isLoading) {
    return `
      <div class="feed-cards-grid">
        ${Array.from({ length: 6 }, () => renderSkeletonCard()).join('')}
      </div>
    `;
  }

  if (reports.length === 0) {
    return renderEmptyState({ showReset: true });
  }

  return `
    <div class="feed-cards-grid">
      ${reports.map((item, idx) => renderItemCard(item, idx, session)).join('')}
    </div>
  `;
}

export function renderDiscoveryFeed(state) {
  const {
    allReports,
    filteredReports,
    isFiltering,
    statusTab,
    statusFilter = '',
    locationKey,
    categoryGroups,
    searchQuery,
    session,
    claims,
  } = state;

  const hasFilter = Boolean(locationKey || categoryGroups.length || statusFilter || searchQuery.trim());
  const activeFilterCount =
    (locationKey ? 1 : 0) + categoryGroups.length + (statusFilter ? 1 : 0) + (searchQuery.trim() ? 1 : 0);
  const totalAktif = allReports.filter((r) => r.status === 'Aktif').length;
  const totalKembali = allReports.filter((r) => r.status === 'Dikembalikan').length;
  const myClaimsCount =
    session?.role === 'mahasiswa' ? claims.filter((c) => c.nim === session.nim).length : 0;
  const bottomInset = session?.role === 'mahasiswa' && myClaimsCount > 0;
  const displayName = session?.nama || (session?.role === 'admin' ? 'Petugas Keamanan' : 'Sivitas Polibatam');

  return `
    <div class="page-container ${bottomInset ? 'feed-wrap--bottom-inset' : ''}" data-discovery-root>
      <section class="campus-pulse-banner" aria-label="Ringkasan kampus">
        <img src="assets/images/bgpoltek.jpeg" alt="" aria-hidden="true" class="campus-pulse-banner__bg" />
        <div class="campus-pulse-banner__content">
          <div class="campus-pulse-banner__left">
            <h2 class="campus-pulse-banner__greeting">Halo, ${escHtml(displayName)}</h2>
            <p class="campus-pulse-banner__sub">
              Pantau temuan terbaru atau laporkan barang hilang di Politeknik Negeri Batam.
            </p>
          </div>
          <div class="campus-pulse-stats" aria-label="Statistik laporan kampus">
            <div class="campus-pulse-stat">
              <span class="campus-pulse-stat__val font-mono-id" data-pulse-aktif>${totalAktif}</span>
              <span class="campus-pulse-stat__label">
                <span class="campus-pulse-dot campus-pulse-dot--clay" aria-hidden="true"></span>
                <span>Barang Aktif</span>
              </span>
            </div>
            <div class="campus-pulse-stat">
              <span class="campus-pulse-stat__val font-mono-id" data-pulse-kembali>${totalKembali}</span>
              <span class="campus-pulse-stat__label">
                <span class="campus-pulse-dot campus-pulse-dot--emerald" aria-hidden="true"></span>
                <span>Berhasil Kembali</span>
              </span>
            </div>
          </div>
        </div>
      </section>

      <section class="metric-strip" aria-label="Statistik langsung kampus" data-metric-strip>
        ${renderMetricStrip(allReports, statusTab, statusFilter)}
      </section>

      <div class="feed-grid">
        <aside aria-label="Filter katalog desktop" class="filter-rail" data-desktop-filter-rail>
          ${renderFilterPanelContent({
            scope: 'feed-desktop',
            searchId: 'feed-search',
            searchQuery,
            locationKey,
            categoryGroups,
            statusFilter,
            hasFilter,
            isDrawer: false,
          })}
        </aside>

        <section aria-label="Katalog laporan barang" aria-busy="${isFiltering ? 'true' : 'false'}" class="grid-items" data-feed-section>
          <p class="sr-only" aria-live="polite" data-feed-sr-status>
            ${isFiltering ? 'Memuat hasil…' : `${filteredReports.length} laporan ditampilkan`}
          </p>

          <header class="catalog-header-bar">
            <div class="catalog-header-bar__row">
              <div class="catalog-header-bar__left">
                <div>
                  <div class="flex flex-wrap items-center gap-2">
                    <h1 class="catalog-header-bar__title" data-feed-title>${TAB_TITLE[statusTab] || 'Semua Laporan'}</h1>
                    <span class="catalog-stat-pill font-mono-id" data-feed-stats>
                      <strong class="text-ink">${totalAktif}</strong> aktif · <strong class="text-ink">${totalKembali}</strong> kembali
                    </span>
                  </div>
                  <p class="catalog-header-bar__sub">Jelajahi laporan barang hilang dan temuan terverifikasi di seluruh gedung Polibatam.</p>
                </div>
              </div>

              <div class="catalog-header-bar__right">
                <div data-catalog-active-chips>
                  ${renderActiveFilterSummary({ locationKey, categoryGroups, statusFilter, searchQuery })}
                </div>
                <span class="meta-mono catalog-count-label" aria-hidden="true" data-feed-count>
                  ${isFiltering ? 'Menyaring…' : `${filteredReports.length} hasil`}
                </span>
                <button
                  type="button"
                  data-filter-drawer-open
                  aria-expanded="${filterDrawerOpen ? 'true' : 'false'}"
                  aria-controls="catalog-filter-drawer"
                  class="catalog-filter-btn ${activeFilterCount > 0 ? 'has-active' : ''}"
                >
                  ${icons.slidersHorizontal('icon-14')}
                  <span>Filter &amp; Cari</span>
                  ${activeFilterCount > 0 ? `<span class="catalog-filter-btn__badge font-mono-id">${activeFilterCount}</span>` : ''}
                </button>
              </div>
            </div>

            <div data-popular-locs>
              ${renderPopularLocationsStrip(allReports, locationKey)}
            </div>
          </header>

          <div data-feed-results>
            ${renderResultsHtml(filteredReports, isFiltering, session)}
          </div>
        </section>
      </div>

      <div
        id="catalog-filter-drawer"
        class="filter-drawer-root ${filterDrawerOpen ? 'is-open' : ''}"
        aria-hidden="${filterDrawerOpen ? 'false' : 'true'}"
        data-filter-drawer
      >
        <div class="filter-drawer-backdrop" data-filter-drawer-close></div>
        <div role="dialog" aria-modal="true" aria-label="Filter Katalog" class="filter-drawer-panel">
          ${renderFilterPanelContent({
            scope: 'feed-drawer',
            searchId: 'feed-drawer-search',
            searchQuery,
            locationKey,
            categoryGroups,
            statusFilter,
            hasFilter,
            isDrawer: true,
          })}
        </div>
      </div>
    </div>
  `;
}

function bindSearchPair(container, inputId, handlers) {
  const input = container.querySelector(`#${inputId}`);
  const clearBtn = container.querySelector(`[data-search-clear="${inputId}"]`);

  if (input) {
    input.addEventListener('input', (e) => {
      const val = e.target.value;
      if (clearBtn) clearBtn.style.display = val ? 'inline-flex' : 'none';
      // Sync sibling search input
      const otherId = inputId === 'feed-search' ? 'feed-drawer-search' : 'feed-search';
      const otherInput = container.querySelector(`#${otherId}`);
      const otherClear = container.querySelector(`[data-search-clear="${otherId}"]`);
      if (otherInput && otherInput.value !== val) otherInput.value = val;
      if (otherClear) otherClear.style.display = val ? 'inline-flex' : 'none';
      handlers.onSearchChange(val);
    });

    input.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && e.target.value) {
        e.target.value = '';
        if (clearBtn) clearBtn.style.display = 'none';
        handlers.onSearchChange('');
      }
    });
  }

  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      if (input) {
        input.value = '';
        input.focus();
      }
      clearBtn.style.display = 'none';
      handlers.onSearchChange('');
    });
  }
}

function bindDiscoveryDynamicControls(container, handlers) {
  container.querySelectorAll('[data-metric-shortcut]').forEach((btn) => {
    btn.addEventListener('click', () => {
      handlers.onMetricShortcut?.(btn.getAttribute('data-metric-shortcut'));
    });
  });

  container.querySelectorAll('[data-popular-loc]').forEach((btn) => {
    btn.addEventListener('click', () => {
      handlers.onLocationToggle(btn.getAttribute('data-popular-loc'));
    });
  });

  container.querySelectorAll('[data-loc-chip]').forEach((btn) => {
    const scope = btn.getAttribute('data-scope');
    if (scope === 'feed-desktop' || scope === 'feed-drawer') {
      btn.addEventListener('click', () => handlers.onLocationToggle(btn.getAttribute('data-loc-chip')));
    }
  });

  container.querySelectorAll('[data-cat-chip]').forEach((btn) => {
    const scope = btn.getAttribute('data-scope');
    if (scope === 'feed-desktop' || scope === 'feed-drawer') {
      btn.addEventListener('click', () => handlers.onCategoryToggle(btn.getAttribute('data-cat-chip')));
    }
  });

  container.querySelectorAll('[data-case-status-chip]').forEach((btn) => {
    const scope = btn.getAttribute('data-scope');
    if (scope === 'feed-desktop' || scope === 'feed-drawer') {
      btn.addEventListener('click', () =>
        handlers.onStatusFilterToggle?.(btn.getAttribute('data-case-status-chip'))
      );
    }
  });

  container.querySelectorAll('[data-reset-filters]').forEach((btn) => {
    btn.addEventListener('click', () => handlers.onResetFilters());
  });

  const clearActiveSearch = container.querySelector('[data-clear-active-search]');
  if (clearActiveSearch) {
    clearActiveSearch.addEventListener('click', () => handlers.onSearchChange(''));
  }

  const clearActiveStatus = container.querySelector('[data-clear-active-status]');
  if (clearActiveStatus) {
    clearActiveStatus.addEventListener('click', () => handlers.onStatusFilterToggle?.(''));
  }

  container.querySelectorAll('[data-clear-active-loc]').forEach((btn) => {
    btn.addEventListener('click', () => handlers.onLocationToggle(btn.getAttribute('data-clear-active-loc')));
  });

  container.querySelectorAll('[data-clear-active-cat]').forEach((btn) => {
    btn.addEventListener('click', () => handlers.onCategoryToggle(btn.getAttribute('data-clear-active-cat')));
  });

  const resultsBox = container.querySelector('[data-feed-results]');
  if (resultsBox) {
    bindItemCards(resultsBox, (id) => handlers.onInspect(id));
    const emptyReset = resultsBox.querySelector('[data-empty-reset]');
    if (emptyReset) emptyReset.addEventListener('click', () => handlers.onResetFilters());
  }
}

export function bindDiscoveryFeed(container, state, handlers) {
  if (filterEscHandler) {
    window.removeEventListener('keydown', filterEscHandler);
    filterEscHandler = null;
  }

  bindSearchPair(container, 'feed-search', handlers);
  bindSearchPair(container, 'feed-drawer-search', handlers);

  const drawerEl = container.querySelector('[data-filter-drawer]');
  const openBtn = container.querySelector('[data-filter-drawer-open]');

  const setDrawerOpen = (open) => {
    filterDrawerOpen = open;
    if (drawerEl) {
      drawerEl.classList.toggle('is-open', open);
      drawerEl.setAttribute('aria-hidden', open ? 'false' : 'true');
    }
    if (openBtn) {
      openBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    }
    document.body.style.overflow = open ? 'hidden' : '';
  };

  if (openBtn) {
    openBtn.addEventListener('click', () => setDrawerOpen(true));
  }
  container.querySelectorAll('[data-filter-drawer-close], [data-filter-drawer-apply]').forEach((btn) => {
    btn.addEventListener('click', () => setDrawerOpen(false));
  });

  filterEscHandler = (e) => {
    if (e.key === 'Escape' && filterDrawerOpen) {
      setDrawerOpen(false);
    }
  };
  window.addEventListener('keydown', filterEscHandler);

  bindDiscoveryDynamicControls(container, handlers);
}

/**
 * Patches dynamic parts of DiscoveryFeed without destroying active search input focus.
 */
export function patchDiscoveryFeed(container, state, handlers) {
  const root = container.querySelector('[data-discovery-root]');
  if (!root) return false;

  const {
    allReports,
    filteredReports,
    isFiltering,
    statusTab,
    statusFilter = '',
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
  if (titleEl) titleEl.textContent = TAB_TITLE[statusTab] || 'Semua Laporan';

  const totalAktif = allReports.filter((r) => r.status === 'Aktif').length;
  const totalKembali = allReports.filter((r) => r.status === 'Dikembalikan').length;

  const statsEl = root.querySelector('[data-feed-stats]');
  if (statsEl) {
    statsEl.innerHTML = `<strong class="text-ink">${totalAktif}</strong> aktif · <strong class="text-ink">${totalKembali}</strong> kembali`;
  }
  const pulseAktif = root.querySelector('[data-pulse-aktif]');
  if (pulseAktif) pulseAktif.textContent = String(totalAktif);
  const pulseKembali = root.querySelector('[data-pulse-kembali]');
  if (pulseKembali) pulseKembali.textContent = String(totalKembali);

  ['feed-search', 'feed-drawer-search'].forEach((id) => {
    const inp = root.querySelector(`#${id}`);
    const clearBtn = root.querySelector(`[data-search-clear="${id}"]`);
    if (inp && document.activeElement !== inp && inp.value !== searchQuery) {
      inp.value = searchQuery;
    }
    if (clearBtn) clearBtn.style.display = searchQuery ? 'inline-flex' : 'none';
  });

  ['feed-desktop', 'feed-drawer'].forEach((scope) => {
    const locWrap = root.querySelector(`[data-feed-locations="${scope}"]`);
    if (locWrap) locWrap.innerHTML = renderLocationChips(locationKey, scope);
    const catWrap = root.querySelector(`[data-feed-categories="${scope}"]`);
    if (catWrap) catWrap.innerHTML = renderCategoryToggles(categoryGroups, scope);
    const statWrap = root.querySelector(`[data-feed-statuses="${scope}"]`);
    if (statWrap) statWrap.innerHTML = renderStatusFilterChips(statusFilter, scope);
  });

  const hasFilter = Boolean(locationKey || categoryGroups.length || statusFilter || searchQuery.trim());
  const activeFilterCount =
    (locationKey ? 1 : 0) + categoryGroups.length + (statusFilter ? 1 : 0) + (searchQuery.trim() ? 1 : 0);

  root.querySelectorAll('.filter-panel-card__head').forEach((head) => {
    const actionsSlot = head.lastElementChild;
    if (!actionsSlot) return;
    const existingReset = actionsSlot.querySelector('[data-reset-filters]');
    if (hasFilter && !existingReset) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('data-reset-filters', '');
      btn.className = 'filter-panel-reset';
      btn.textContent = 'Reset';
      actionsSlot.prepend(btn);
    } else if (!hasFilter && existingReset) {
      existingReset.remove();
    }
  });

  const activeChipsWrap = root.querySelector('[data-catalog-active-chips]');
  if (activeChipsWrap) {
    activeChipsWrap.innerHTML = renderActiveFilterSummary({ locationKey, categoryGroups, statusFilter, searchQuery });
  }

  const metricStripEl = root.querySelector('[data-metric-strip]');
  if (metricStripEl) {
    metricStripEl.innerHTML = renderMetricStrip(allReports, statusTab, statusFilter);
  }

  const popularLocsEl = root.querySelector('[data-popular-locs]');
  if (popularLocsEl) {
    popularLocsEl.innerHTML = renderPopularLocationsStrip(allReports, locationKey);
  }

  const openFilterBtn = root.querySelector('[data-filter-drawer-open]');
  if (openFilterBtn) {
    openFilterBtn.classList.toggle('has-active', activeFilterCount > 0);
    openFilterBtn.innerHTML = `
      ${icons.slidersHorizontal('icon-14')}
      <span>Filter &amp; Cari</span>
      ${activeFilterCount > 0 ? `<span class="catalog-filter-btn__badge font-mono-id">${activeFilterCount}</span>` : ''}
    `;
  }

  const section = root.querySelector('[data-feed-section]');
  if (section) section.setAttribute('aria-busy', isFiltering ? 'true' : 'false');

  const srStatus = root.querySelector('[data-feed-sr-status]');
  if (srStatus) srStatus.textContent = isFiltering ? 'Memuat hasil…' : `${filteredReports.length} laporan ditampilkan`;

  const countEl = root.querySelector('[data-feed-count]');
  if (countEl) countEl.textContent = isFiltering ? 'Menyaring…' : `${filteredReports.length} hasil`;

  const resultsWrap = root.querySelector('[data-feed-results]');
  if (resultsWrap) resultsWrap.innerHTML = renderResultsHtml(filteredReports, isFiltering, session);

  bindDiscoveryDynamicControls(root, handlers);
  return true;
}
