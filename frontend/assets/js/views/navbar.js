// Structured 3-Zone Sticky Navbar + Contained User Account Dropdown Pill

import { IMG_FALLBACK_ATTR, resolveMediaUrl } from '../api.js';
import { icons } from '../icons.js';
import { escHtml } from '../printDocs.js';
import { computeTabCounts } from '../state.js';

export const STATUS_TABS = [
  { key: 'semua', label: 'Semua' },
  { key: 'hilang', label: 'Hilang' },
  { key: 'ditemukan', label: 'Ditemukan' },
];

let accountMenuOpen = false;
let outsideClickHandler = null;
let escapeKeyHandler = null;

export function renderStatusTabs({ value, counts = null, fullWidth = false, scope = 'nav' }) {
  const buttons = STATUS_TABS.map((tab) => {
    const active = value === tab.key;
    const countHtml =
      counts && counts[tab.key] !== undefined
        ? `<span class="font-mono-id status-tabs__count">${counts[tab.key]}</span>`
        : '';
    return `
      <button
        type="button"
        aria-pressed="${active ? 'true' : 'false'}"
        data-status-tab="${tab.key}"
        data-scope="${scope}"
        class="status-tabs__btn ${active ? 'is-active' : ''}"
      >
        <span>${tab.label}</span>
        ${countHtml}
      </button>
    `;
  }).join('');

  return `
    <div
      role="group"
      aria-label="Filter status laporan"
      class="status-tabs ${fullWidth ? 'status-tabs--full' : 'status-tabs--inline'}"
    >
      ${buttons}
    </div>
  `;
}

export function renderNavbar(state) {
  const { session, activePage, statusTab, allReports, claims } = state;
  const isAdmin = session?.role === 'admin';
  const showTabs = activePage !== 'lapor' && activePage !== 'settings';
  const tabCounts = computeTabCounts(allReports);
  const myClaimsCount =
    session?.role === 'mahasiswa'
      ? claims.filter((c) => c.nim === session.nim).length
      : 0;

  const isFeedActive = activePage === 'discovery' || activePage === 'daftar';
  const fullName = session?.nama || (isAdmin ? 'Petugas Keamanan' : 'Mahasiswa');
  const firstName = fullName.split(' ')[0];
  const avatarInitial = (firstName[0] || 'U').toUpperCase();
  const avatarUrl = session?.avatar_url ? resolveMediaUrl(session.avatar_url) : '';
  const avatarHtml = avatarUrl
    ? `<img src="${escHtml(avatarUrl)}" alt="${escHtml(fullName)}" ${IMG_FALLBACK_ATTR} class="account-avatar__img" />`
    : escHtml(avatarInitial);

  const primaryLinksHtml = isAdmin
    ? `
      <nav aria-label="Navigasi utama" class="navbar-nav-links">
        <button type="button" data-nav="discovery" class="navbar-nav-link ${isFeedActive ? 'is-active' : ''}" ${isFeedActive ? 'aria-current="page"' : ''}>
          Feed
        </button>
        <button type="button" data-nav="admin" class="navbar-nav-link ${activePage === 'admin' ? 'is-active' : ''}" ${activePage === 'admin' ? 'aria-current="page"' : ''}>
          Pos Keamanan
        </button>
      </nav>
    `
    : `
      <nav aria-label="Navigasi utama" class="navbar-nav-links">
        <button type="button" data-nav="discovery" class="navbar-nav-link ${isFeedActive ? 'is-active' : ''}" ${isFeedActive ? 'aria-current="page"' : ''}>
          Feed
        </button>
        <button type="button" data-nav="dashboard" class="navbar-nav-link ${activePage === 'dashboard' ? 'is-active' : ''}" ${activePage === 'dashboard' ? 'aria-current="page"' : ''}>
          Laporan Saya
        </button>
      </nav>
    `;

  const accountDropdownHtml = session
    ? `
      <div class="account-menu-wrap" data-account-menu>
        <button
          type="button"
          data-account-toggle
          aria-haspopup="menu"
          aria-expanded="${accountMenuOpen ? 'true' : 'false'}"
          class="account-trigger-pill ${accountMenuOpen ? 'is-open' : ''}"
          title="${escHtml(fullName)}"
        >
          <span class="account-avatar" aria-hidden="true">${avatarHtml}</span>
          <span class="account-trigger-name hidden-xs">${escHtml(firstName)}</span>
          <span class="account-trigger-caret" aria-hidden="true">${icons.chevronDown('icon-14')}</span>
        </button>

        <div
          role="menu"
          aria-label="Menu akun pengguna"
          class="account-dropdown ${accountMenuOpen ? 'is-open' : ''}"
          data-account-dropdown
        >
          <div class="account-dropdown__header">
            <p class="truncate text-sm font-bold text-ink">${escHtml(fullName)}</p>
            <span class="badge-status badge-neutral font-mono-id mt-1">
              ${isAdmin ? 'Admin · Pos Keamanan' : `NIM ${escHtml(session.nim)}`}
            </span>
          </div>

          <div class="account-dropdown__list">
            <button type="button" role="menuitem" data-nav="settings" data-close-account class="account-menu-item ${activePage === 'settings' ? 'is-active' : ''}">
              ${icons.settings('icon-14')}
              <span class="flex-1 text-left">Pengaturan Akun</span>
            </button>
            ${
              !isAdmin
                ? `
                  <button type="button" role="menuitem" data-nav="dashboard" data-close-account class="account-menu-item">
                    ${icons.fileText('icon-14')}
                    <span class="flex-1 text-left">Laporan Saya</span>
                  </button>
                  <button type="button" role="menuitem" data-open-claims data-close-account class="account-menu-item">
                    ${icons.shieldCheck('icon-14')}
                    <span class="flex-1 text-left">Klaim Saya</span>
                    ${
                      myClaimsCount > 0
                        ? `<span class="font-mono-id navbar-claim-badge">${myClaimsCount}</span>`
                        : `<span class="font-mono-id text-xs text-muted">0</span>`
                    }
                  </button>
                `
                : `
                  <button type="button" role="menuitem" data-nav="admin" data-close-account class="account-menu-item">
                    ${icons.layoutDashboard('icon-14')}
                    <span class="flex-1 text-left">Pos Keamanan</span>
                  </button>
                  <button type="button" role="menuitem" data-nav="discovery" data-close-account class="account-menu-item">
                    ${icons.search('icon-14')}
                    <span class="flex-1 text-left">Katalog Publik</span>
                  </button>
                `
            }
          </div>

          <div class="account-dropdown__footer">
            <button type="button" role="menuitem" data-logout data-close-account class="account-menu-item account-menu-item--danger">
              ${icons.logOut('icon-14')}
              <span class="flex-1 text-left">Keluar</span>
            </button>
          </div>
        </div>
      </div>
    `
    : '';

  return `
    <header class="navbar-main no-print">
      <div class="navbar-inner">
        <div class="navbar-left">
          <button type="button" data-nav="discovery" class="navbar-brand" aria-label="FindIt Polibatam, ke beranda">
            <span class="navbar-brand__title">FindIt</span>
            <span class="navbar-brand__sub hidden-xs">/ Polibatam</span>
          </button>
          ${primaryLinksHtml}
        </div>

        ${
          showTabs
            ? `<div class="navbar-tabs-desktop">
                ${renderStatusTabs({ value: statusTab, counts: tabCounts, fullWidth: false, scope: 'nav-desktop' })}
              </div>`
            : ''
        }

        <div class="navbar-actions">
          <button type="button" data-open-report class="navbar-cta-btn">
            ${icons.plus('icon-14')}
            <span class="hidden-xs">Lapor Barang</span>
            <span class="only-xs">Lapor</span>
          </button>
          ${accountDropdownHtml}
        </div>
      </div>

      ${
        showTabs
          ? `<div class="navbar-tabs-mobile">
              <div class="navbar-mobile-subinner">
                ${renderStatusTabs({ value: statusTab, counts: tabCounts, fullWidth: true, scope: 'nav-mobile' })}
              </div>
            </div>`
          : ''
      }
    </header>
  `;
}

export function bindNavbar(container, handlers) {
  if (outsideClickHandler) {
    document.removeEventListener('click', outsideClickHandler);
    outsideClickHandler = null;
  }
  if (escapeKeyHandler) {
    window.removeEventListener('keydown', escapeKeyHandler);
    escapeKeyHandler = null;
  }

  const menuWrap = container.querySelector('[data-account-menu]');
  const toggleBtn = container.querySelector('[data-account-toggle]');
  const dropdownEl = container.querySelector('[data-account-dropdown]');

  const setAccountOpen = (open) => {
    accountMenuOpen = open;
    if (toggleBtn) {
      toggleBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      toggleBtn.classList.toggle('is-open', open);
    }
    if (dropdownEl) {
      dropdownEl.classList.toggle('is-open', open);
    }
  };

  if (toggleBtn && dropdownEl) {
    toggleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      setAccountOpen(!accountMenuOpen);
    });

    outsideClickHandler = (e) => {
      if (accountMenuOpen && menuWrap && !menuWrap.contains(e.target)) {
        setAccountOpen(false);
      }
    };
    escapeKeyHandler = (e) => {
      if (e.key === 'Escape' && accountMenuOpen) {
        setAccountOpen(false);
        toggleBtn.focus();
      }
    };
    document.addEventListener('click', outsideClickHandler);
    window.addEventListener('keydown', escapeKeyHandler);
  }

  container.querySelectorAll('[data-close-account]').forEach((btn) => {
    btn.addEventListener('click', () => setAccountOpen(false));
  });
  container.querySelectorAll('[data-nav]').forEach((btn) => {
    btn.addEventListener('click', () => handlers.onNavigate(btn.getAttribute('data-nav')));
  });
  container.querySelectorAll('[data-status-tab]').forEach((btn) => {
    btn.addEventListener('click', () => handlers.onStatusTab(btn.getAttribute('data-status-tab')));
  });
  container.querySelectorAll('[data-open-claims]').forEach((btn) => {
    btn.addEventListener('click', () => handlers.onOpenClaims());
  });
  container.querySelectorAll('[data-logout]').forEach((btn) => {
    btn.addEventListener('click', () => handlers.onLogout());
  });
  container.querySelectorAll('[data-open-report]').forEach((btn) => {
    btn.addEventListener('click', () => handlers.onOpenReport());
  });
}
