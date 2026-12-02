// Inline SVG icon helpers matching lucide-react & ClayBadge SVGs

let clayUid = 0;

function svgIcon(paths, sizeClass = 'icon-16', extraAttrs = '') {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="${sizeClass}" aria-hidden="true" ${extraAttrs}>${paths}</svg>`;
}

export const icons = {
  arrowLeft: (cls = 'icon-16') =>
    svgIcon('<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>', cls),
  arrowRight: (cls = 'icon-16') =>
    svgIcon('<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>', cls),
  alertCircle: (cls = 'icon-16') =>
    svgIcon('<circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/>', cls),
  alertTriangle: (cls = 'icon-20') =>
    svgIcon('<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>', cls),
  camera: (cls = 'icon-14') =>
    svgIcon('<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>', cls),
  check: (cls = 'icon-16') =>
    svgIcon('<path d="M20 6 9 17l-5-5"/>', cls),
  checkCircle2: (cls = 'icon-16') =>
    svgIcon('<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>', cls),
  chevronDown: (cls = 'icon-16') =>
    svgIcon('<path d="m6 9 6 6 6-6"/>', cls),
  copy: (cls = 'icon-14') =>
    svgIcon('<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>', cls),
  database: (cls = 'icon-16') =>
    svgIcon('<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5V19A9 3 0 0 0 21 19V5"/><path d="M3 12A9 3 0 0 0 21 12"/>', cls),
  download: (cls = 'icon-16') =>
    svgIcon('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>', cls),
  edit3: (cls = 'icon-16') =>
    svgIcon('<path d="M12 20h9"/><path d="M16.376 3.622a1 1 0 0 1 3.002 3.002L7.368 18.635a2 2 0 0 1-.855.506l-2.872.838a.5.5 0 0 1-.62-.62l.838-2.872a2 2 0 0 1 .506-.854z"/>', cls),
  externalLink: (cls = 'icon-16') =>
    svgIcon('<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>', cls),
  eye: (cls = 'icon-16') =>
    svgIcon('<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>', cls),
  eyeOff: (cls = 'icon-16') =>
    svgIcon('<path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"/><path d="M14.084 14.158a3 3 0 0 1-4.242-4.242"/><path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"/><path d="m2 2 20 20"/>', cls),
  fileDown: (cls = 'icon-16') =>
    svgIcon('<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M12 18v-6"/><path d="m9 15 3 3 3-3"/>', cls),
  fileText: (cls = 'icon-20') =>
    svgIcon('<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>', cls),
  folderKanban: (cls = 'icon-16') =>
    svgIcon('<path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z"/><path d="M8 10v4"/><path d="M12 10v2"/><path d="M16 10v6"/>', cls),
  idCard: (cls = 'icon-16') =>
    svgIcon('<rect width="20" height="14" x="2" y="5" rx="2"/><circle cx="8" cy="12" r="2"/><path d="M14 10h4"/><path d="M14 14h3"/>', cls),
  imageOff: (cls = 'icon-20') =>
    svgIcon('<line x1="2" x2="22" y1="2" y2="22"/><path d="M10.41 10.41a2 2 0 1 1-2.83-2.83"/><line x1="13.5" x2="6" y1="13.5" y2="21"/><line x1="18" x2="21" y1="12" y2="15"/><path d="M3.59 3.59A1.99 1.99 0 0 0 3 5v14a2 2 0 0 0 2 2h14c.55 0 1.052-.22 1.41-.59"/><path d="M21 15V5a2 2 0 0 0-2-2H9"/>', cls),
  info: (cls = 'icon-20') =>
    svgIcon('<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>', cls),
  layoutDashboard: (cls = 'icon-16') =>
    svgIcon('<rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/>', cls),
  lock: (cls = 'icon-14', label = '') =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="${cls}" ${label ? `aria-label="${label}"` : 'aria-hidden="true"'}><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`,
  logOut: (cls = 'icon-16') =>
    svgIcon('<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/>', cls),
  mail: (cls = 'icon-16') =>
    svgIcon('<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>', cls),
  mapPin: (cls = 'icon-14') =>
    svgIcon('<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>', cls),
  messageCircle: (cls = 'icon-16') =>
    svgIcon('<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>', cls),
  palette: (cls = 'icon-16') =>
    svgIcon('<circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/>', cls),
  phone: (cls = 'icon-16') =>
    svgIcon('<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>', cls),
  plus: (cls = 'icon-16') =>
    svgIcon('<path d="M5 12h14"/><path d="M12 5v14"/>', cls),
  printer: (cls = 'icon-16') =>
    svgIcon('<path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 9V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6"/><rect x="6" y="14" width="12" height="8" rx="1"/>', cls),
  refreshCw: (cls = 'icon-14') =>
    svgIcon('<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>', cls),
  search: (cls = 'icon-16') =>
    svgIcon('<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>', cls),
  settings: (cls = 'icon-16') =>
    svgIcon('<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>', cls),
  shieldCheck: (cls = 'icon-14') =>
    svgIcon('<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>', cls),
  slidersHorizontal: (cls = 'icon-14') =>
    svgIcon('<line x1="21" x2="14" y1="4" y2="4"/><line x1="10" x2="3" y1="4" y2="4"/><line x1="21" x2="12" y1="12" y2="12"/><line x1="8" x2="3" y1="12" y2="12"/><line x1="21" x2="16" y1="20" y2="20"/><line x1="12" x2="3" y1="20" y2="20"/><line x1="14" x2="14" y1="2" y2="6"/><line x1="8" x2="8" y1="10" y2="14"/><line x1="16" x2="16" y1="18" y2="22"/>', cls),
  trash2: (cls = 'icon-16') =>
    svgIcon('<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/>', cls),
  upload: (cls = 'icon-20') =>
    svgIcon('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/>', cls),
  user: (cls = 'icon-16') =>
    svgIcon('<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>', cls),
  users: (cls = 'icon-16') =>
    svgIcon('<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>', cls),
  x: (cls = 'icon-16') =>
    svgIcon('<path d="M18 6 6 18"/><path d="m6 6 12 12"/>', cls),
  xCircle: (cls = 'icon-14') =>
    svgIcon('<circle cx="12" cy="12" r="10"/><path d="m15 9-6 6"/><path d="m9 9 6 6"/>', cls),
};

/**
 * Cute matte 3D clay-style mini spot illustrations for category pills & bento badges.
 */
export function renderClayBadge(kind, size = 26, className = '') {
  const uid = ++clayUid;
  const open = `<svg width="${size}" height="${size}" viewBox="0 0 36 36" fill="none" class="shrink-0 ${className}" aria-hidden="true">`;

  switch (kind) {
    case 'keys':
      return `${open}
        <defs>
          <radialGradient id="clayAmber-${uid}" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stop-color="#FDE68A" />
            <stop offset="55%" stop-color="#F59E0B" />
            <stop offset="100%" stop-color="#D97706" />
          </radialGradient>
        </defs>
        <circle cx="13" cy="14" r="8" fill="url(#clayAmber-${uid})" />
        <circle cx="13" cy="14" r="3.4" fill="#F8FAFC" />
        <rect x="18" y="12" width="13" height="4.5" rx="2.25" fill="url(#clayAmber-${uid})" />
        <rect x="24" y="16" width="3.2" height="5" rx="1.4" fill="#D97706" />
        <rect x="28.5" y="16" width="2.8" height="3.8" rx="1.3" fill="#B45309" />
      </svg>`;

    case 'tumbler':
      return `${open}
        <defs>
          <linearGradient id="clayNavy-${uid}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#3B82F6" />
            <stop offset="55%" stop-color="#1E3A8A" />
            <stop offset="100%" stop-color="#172554" />
          </linearGradient>
        </defs>
        <rect x="12" y="4" width="12" height="5" rx="2.5" fill="#94A3B8" />
        <rect x="10.5" y="8" width="15" height="23" rx="5.5" fill="url(#clayNavy-${uid})" />
        <rect x="13" y="11" width="3" height="14" rx="1.5" fill="rgba(255,255,255,0.28)" />
        <rect x="10.5" y="17" width="15" height="4" fill="#10B981" opacity="0.88" />
      </svg>`;

    case 'idcard':
      return `${open}
        <defs>
          <linearGradient id="clayCard-${uid}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#FFFFFF" />
            <stop offset="100%" stop-color="#E2E8F0" />
          </linearGradient>
        </defs>
        <rect x="15" y="3" width="6" height="6" rx="2" fill="#1E3A8A" />
        <rect x="5" y="8" width="26" height="20" rx="4.5" fill="url(#clayCard-${uid})" stroke="#CBD5E1" stroke-width="1" />
        <rect x="5" y="8" width="26" height="5.5" rx="3" fill="#1E3A8A" />
        <rect x="8.5" y="16" width="6.5" height="8" rx="2" fill="#3B82F6" />
        <rect x="17.5" y="16.5" width="10" height="2.6" rx="1.3" fill="#64748B" />
        <rect x="17.5" y="21" width="7" height="2.4" rx="1.2" fill="#94A3B8" />
      </svg>`;

    case 'electronics':
      return `${open}
        <defs>
          <linearGradient id="claySlate-${uid}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#475569" />
            <stop offset="100%" stop-color="#1E293B" />
          </linearGradient>
        </defs>
        <rect x="5" y="7" width="26" height="17" rx="3.5" fill="url(#claySlate-${uid})" />
        <rect x="7.5" y="9.5" width="21" height="12" rx="2" fill="#DBEAFE" />
        <circle cx="18" cy="15.5" r="3" fill="#10B981" />
        <rect x="3" y="24.5" width="30" height="4.5" rx="2.25" fill="#94A3B8" />
      </svg>`;

    case 'wallet':
      return `${open}
        <defs>
          <linearGradient id="clayLeather-${uid}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#D97706" />
            <stop offset="100%" stop-color="#92400E" />
          </linearGradient>
        </defs>
        <rect x="5" y="9" width="25" height="19" rx="5" fill="url(#clayLeather-${uid})" />
        <rect x="20" y="14.5" width="11" height="8" rx="3" fill="#F59E0B" />
        <circle cx="24" cy="18.5" r="1.8" fill="#FFFBEB" />
        <rect x="8" y="12" width="11" height="2" rx="1" fill="rgba(255,255,255,0.28)" />
      </svg>`;

    case 'backpack':
      return `${open}
        <defs>
          <linearGradient id="clayCoral-${uid}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#F87171" />
            <stop offset="100%" stop-color="#DC2626" />
          </linearGradient>
        </defs>
        <path d="M13 8C13 5.5 23 5.5 23 8" stroke="#1E3A8A" stroke-width="3" stroke-linecap="round" />
        <rect x="8" y="8" width="20" height="23" rx="7" fill="url(#clayCoral-${uid})" />
        <rect x="11" y="18" width="14" height="10" rx="4" fill="#B91C1C" />
        <rect x="14" y="14" width="8" height="2.2" rx="1.1" fill="#FCA5A5" />
      </svg>`;

    case 'all':
    default:
      return `${open}
        <defs>
          <radialGradient id="clayLens-${uid}" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stop-color="#FDE68A" />
            <stop offset="100%" stop-color="#F59E0B" />
          </radialGradient>
        </defs>
        <circle cx="15.5" cy="15.5" r="9.5" fill="url(#clayLens-${uid})" />
        <circle cx="15.5" cy="15.5" r="5.5" fill="#EFF6FF" />
        <rect x="22" y="20.5" width="4.5" height="11" rx="2.25" transform="rotate(-45 22 20.5)" fill="#1E3A8A" />
      </svg>`;
  }
}
