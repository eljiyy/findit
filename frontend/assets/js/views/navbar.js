// Navbar & segmented StatusTabs view

import { icons } from '../icons.js';
import { escHtml } from '../printDocs.js';
import { computeTabCounts } from '../state.js';

export const STATUS_TABS = [
  { key: 'semua', label: 'Semua' },
  { key: 'hilang', label: 'Hilang' },
  { key: 'ditemukan', label: 'Ditemukan' },
];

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
  const showTabs = activePage !== 'lapor';
  const tabCounts = computeTabCounts(allReports);
  const myClaimsCount = session?.role === 'mahasiswa'
    ? claims.filter((c) => c.nim === session.nim).length
    : 0;

  let authSection = '';
  if (isAdmin) {
    authSection = `
      <button type="button" data-nav="admin" class="secondary-btn px-3 text-sm font-medium">
        ${icons.layoutDashboard('icon-16')}
        <span class="hidden-xs">Command desk</span>
      </button>
      <button type="button" data-logout class="icon-btn" aria-label="Keluar dari akun" title="Keluar">
        ${icons.logOut('icon-16')}
      </button>
    `;
  } else if (session) {
    const firstName = (session.nama || '').split(' ')[0];
    authSection = `
      <div class="flex items-center gap-1">
        <button
          type="button"
          data-open-claims
          class="navbar-claim-btn"
          aria-label="Klaim saya, ${myClaimsCount} klaim"
        >
          <span class="hidden-lg">Klaim Saya</span>
          <span class="font-mono-id navbar-claim-badge">${myClaimsCount}</span>
        </button>
        <button
          type="button"
          data-nav="dashboard"
          ${activePage === 'dashboard' ? 'aria-current="page"' : ''}
          class="profile-pill ${activePage === 'dashboard' ? 'is-active' : ''}"
          title="Laporan saya"
        >
          <span class="font-semibold">${escHtml(firstName)}</span>
          <span aria-hidden="true">•</span>
          <span class="font-mono-id text-xs hidden-xs">${escHtml(session.nim)}</span>
        </button>
        <button type="button" data-logout class="icon-btn" aria-label="Keluar dari akun" title="Keluar">
          ${icons.logOut('icon-16')}
        </button>
      </div>
    `;
  } else {
    authSection = `
      <button type="button" data-open-login class="text-link-plain px-3">
        Masuk
      </button>
    `;
  }

  return `
    <header class="navbar-main no-print">
      <div class="page-container navbar-inner">
        <button type="button" data-nav="discovery" class="navbar-brand" aria-label="FindIt Polibatam, ke beranda">
          <span class="navbar-brand__title">FindIt</span>
          <span class="meta-mono hidden-xs">/ Polibatam</span>
        </button>

        ${
          showTabs
            ? `<div class="navbar-tabs-desktop">
                ${renderStatusTabs({ value: statusTab, counts: tabCounts, fullWidth: false, scope: 'nav-desktop' })}
              </div>`
            : ''
        }

        <div class="navbar-actions">
          ${authSection}
          <button type="button" data-open-report class="primary-btn px-4 text-sm">
            ${icons.plus('icon-16')}
            <span class="hidden-xs">Lapor Barang</span>
            <span class="only-xs">Lapor</span>
          </button>
        </div>
      </div>

      ${
        showTabs
          ? `<div class="navbar-tabs-mobile">
              ${renderStatusTabs({ value: statusTab, counts: null, fullWidth: true, scope: 'nav-mobile' })}
            </div>`
          : ''
      }
    </header>
  `;
}

export function bindNavbar(container, handlers) {
  container.querySelectorAll('[data-nav]').forEach((btn) => {
    btn.addEventListener('click', () => handlers.onNavigate(btn.getAttribute('data-nav')));
  });
  container.querySelectorAll('[data-status-tab]').forEach((btn) => {
    btn.addEventListener('click', () => handlers.onStatusTab(btn.getAttribute('data-status-tab')));
  });
  container.querySelectorAll('[data-open-claims]').forEach((btn) => {
    btn.addEventListener('click', () => handlers.onOpenClaims());
  });
  container.querySelectorAll('[data-open-login]').forEach((btn) => {
    btn.addEventListener('click', () => handlers.onOpenLogin('mahasiswa'));
  });
  container.querySelectorAll('[data-logout]').forEach((btn) => {
    btn.addEventListener('click', () => handlers.onLogout());
  });
  container.querySelectorAll('[data-open-report]').forEach((btn) => {
    btn.addEventListener('click', () => handlers.onOpenReport());
  });
}
