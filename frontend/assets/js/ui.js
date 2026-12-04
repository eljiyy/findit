// Shared pure UI building blocks (StatusBadge, StatusTracker, DropZone, ItemCard, FeedStates, FilterBar, TopProgressBar)

import { icons } from './icons.js';
import { escHtml } from './printDocs.js';
import { IMG_FALLBACK_ATTR, resolveMediaUrl } from './api.js';
import { ADMIN_WA_NUMBER, formatRelativeTimeID } from './state.js';

/* ==================== TOP PROGRESS BAR ==================== */
let progressTimer = null;
let hideTimer = null;
let currentProgress = 0;

export function renderTopProgressBar(active, fixed = true) {
  return `
    <div aria-hidden="true" class="top-progress ${fixed ? 'top-progress--fixed' : 'top-progress--absolute'}" data-top-progress="${fixed ? 'main' : 'demo'}">
      <div class="top-progress__bar" style="width:${active ? 24 : 0}%;opacity:${active ? 1 : 0};"></div>
    </div>
  `;
}

export function updateTopProgressBar(el, active) {
  if (!el) return;
  const bar = el.querySelector('.top-progress__bar');
  if (!bar) return;

  if (active) {
    window.clearTimeout(hideTimer);
    if (!progressTimer) {
      currentProgress = 12;
      bar.style.opacity = '1';
      bar.style.width = `${currentProgress}%`;
      progressTimer = window.setInterval(() => {
        currentProgress = currentProgress + (90 - currentProgress) * 0.18;
        bar.style.width = `${currentProgress}%`;
      }, 160);
    }
  } else {
    if (progressTimer) {
      window.clearInterval(progressTimer);
      progressTimer = null;
    }
    if (currentProgress > 0 || bar.style.opacity === '1') {
      bar.style.width = '100%';
      hideTimer = window.setTimeout(() => {
        bar.style.opacity = '0';
        bar.style.width = '0%';
        currentProgress = 0;
      }, 420);
    }
  }
}

/* ==================== STATUS BADGES ==================== */
export function renderTipeBadge(tipe) {
  const tone = tipe === 'Hilang' ? 'badge-rose' : 'badge-green';
  return `<span class="badge-status ${tone}">${escHtml(tipe)}</span>`;
}

export function renderCaseStatusBadge(status) {
  const tone =
    status === 'Dikembalikan' || status === 'Ditutup'
      ? 'badge-green'
      : status === 'Cocok/Ditemukan'
        ? 'badge-amber'
        : 'badge-neutral';
  const label = status === 'Dikembalikan' || status === 'Ditutup' ? `Selesai · ${status}` : status;
  return `<span class="badge-status ${tone}">${escHtml(label)}</span>`;
}

export function renderVerifBadge(verifikasi) {
  const tone = verifikasi === 'Valid' ? 'badge-green' : verifikasi === 'Menunggu' ? 'badge-amber' : 'badge-rose';
  const label = verifikasi === 'Menunggu' ? 'Menunggu verifikasi' : verifikasi;
  return `<span class="badge-status ${tone}">${escHtml(label)}</span>`;
}

export function renderScoreBadge(skor = 0) {
  const tier = skor >= 80 ? 'Tinggi' : skor >= 60 ? 'Sedang' : 'Rendah';
  const tone = skor >= 80 ? 'badge-green' : skor >= 60 ? 'badge-amber' : 'badge-rose';
  return `<span class="badge-score font-mono-id ${tone}">${Number(skor)}% · ${tier}</span>`;
}

/* ==================== USER AVATAR WITH INITIALS FALLBACK ==================== */
export const AVATAR_FALLBACK_ONERROR =
  "this.onerror=null;this.style.display='none';if(this.nextElementSibling)this.nextElementSibling.style.display='inline-flex';";

export function getInitials(fullName, maxChars = 1) {
  const parts = String(fullName || 'U')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'U';
  if (maxChars >= 2 && parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return (parts[0][0] || 'U').toUpperCase();
}

export function renderAvatarContent(
  rawUrl,
  fullName,
  { imgClass = 'account-avatar__img', initialClass = 'account-avatar__fallback', maxInitials = 1 } = {}
) {
  const initials = getInitials(fullName, maxInitials);
  const resolved = rawUrl ? resolveMediaUrl(rawUrl, '') : '';
  if (!resolved) {
    return `<span class="${initialClass}" aria-hidden="true">${escHtml(initials)}</span>`;
  }
  return `<img src="${escHtml(resolved)}" alt="Foto profil ${escHtml(fullName || 'Pengguna')}" onerror="${AVATAR_FALLBACK_ONERROR}" class="${imgClass}" /><span class="${initialClass}" style="display:none;" aria-hidden="true">${escHtml(initials)}</span>`;
}

/* ==================== STATUS TRACKER ==================== */
export const CLAIM_STEPS = ['Diajukan', 'Verifikasi Bukti', 'Serah Terima'];

export function renderStatusTracker(completed, label = 'Status klaim', compact = false) {
  const stepsHtml = CLAIM_STEPS.map((step, i) => {
    const done = i < completed;
    const current = i === completed;
    const last = i === CLAIM_STEPS.length - 1;
    const dotSize = compact ? 'tracker-dot--sm' : 'tracker-dot--lg';
    const dotState = done
      ? 'tracker-dot--done'
      : current
        ? 'tracker-dot--current'
        : 'tracker-dot--pending';
    const lineState = done ? 'tracker-line--done' : 'tracker-line--pending';
    const textSize = compact ? 'text-xs' : 'text-sm';
    const textTone = done || current ? 'font-semibold text-ink' : 'text-muted';

    return `
      <li ${current ? 'aria-current="step"' : ''} class="tracker-step">
        <div class="tracker-step__top">
          <span class="font-mono-id tracker-dot ${dotSize} ${dotState}">
            ${done ? icons.check(compact ? 'icon-12' : 'icon-16') : i + 1}
          </span>
          ${!last ? `<span aria-hidden="true" class="tracker-line ${lineState}"></span>` : ''}
        </div>
        <span class="${textSize} leading-5 ${textTone}" style="padding-right:0.5rem;">${step}</span>
        ${!compact ? `<span class="meta-mono">${done ? 'Selesai' : current ? 'Berjalan' : 'Menunggu'}</span>` : ''}
      </li>
    `;
  }).join('');

  return `<ol aria-label="${escHtml(label)}" class="status-tracker">${stepsHtml}</ol>`;
}

/* ==================== DROPZONE ==================== */
export function formatBytes(bytes) {
  if (!bytes) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function renderDropZone({ id, label, hint, accept, value, error = '' }) {
  const errorId = `${id}-error`;
  if (value) {
    const thumb = value.previewUrl
      ? `<div class="dropzone-preview-media">
          <img src="${escHtml(resolveMediaUrl(value.previewUrl))}" alt="" ${IMG_FALLBACK_ATTR} />
          <label for="${escHtml(id)}-replace" class="dropzone-replace-btn">
            ${icons.camera('icon-12')}
            <span>Ganti Foto</span>
            <input id="${escHtml(id)}-replace" type="file" accept="${escHtml(accept)}" class="sr-only" data-dz-replace="${escHtml(id)}" />
          </label>
        </div>`
      : '';
    return `
      <div class="flex-col gap-2" data-dropzone="${escHtml(id)}">
        <span class="text-sm font-semibold text-ink">${escHtml(label)}</span>
        <div class="dropzone-preview-box">
          ${thumb}
          <div class="dropzone-preview-row">
            ${!value.previewUrl ? `<div class="flex items-center justify-center rounded-lg bg-hairline shrink-0" style="width:40px;height:40px;">${icons.fileText('icon-20 text-ink')}</div>` : ''}
            <div class="min-w-0 flex-1">
              <p class="truncate text-sm font-semibold text-ink">${escHtml(value.name)}</p>
              <p class="meta-mono">${value.size ? formatBytes(value.size) : 'Gambar siap'}</p>
            </div>
            <button type="button" class="icon-btn icon-btn-hairline" data-dz-clear="${escHtml(id)}" aria-label="Hapus file ${escHtml(value.name)}">
              ${icons.x('icon-16')}
            </button>
          </div>
        </div>
        ${error ? `<p id="${escHtml(errorId)}" role="alert" class="field-error">${icons.alertCircle('icon-16')}<span>${escHtml(error)}</span></p>` : ''}
      </div>
    `;
  }

  return `
    <div class="flex-col gap-3" data-dropzone="${escHtml(id)}">
      <span class="text-sm font-semibold text-ink">${escHtml(label)}</span>
      <label for="${escHtml(id)}" class="dropzone-area ${error ? 'is-error' : ''}" data-dz-label="${escHtml(id)}">
        ${icons.upload('icon-20 text-ink')}
        <span class="text-sm font-semibold text-ink" data-dz-prompt="${escHtml(id)}">Seret file ke sini atau pilih file</span>
        <span class="meta-mono">${escHtml(hint)}</span>
        <input
          id="${escHtml(id)}"
          type="file"
          accept="${escHtml(accept)}"
          class="sr-only"
          data-dz-input="${escHtml(id)}"
          ${error ? `aria-describedby="${escHtml(errorId)}" aria-invalid="true"` : ''}
        />
      </label>
      ${error ? `<p id="${escHtml(errorId)}" role="alert" class="field-error">${icons.alertCircle('icon-16')}<span>${escHtml(error)}</span></p>` : ''}
    </div>
  `;
}

export function bindDropZone(container, id, { onSelect, onClear }) {
  const label = container.querySelector(`[data-dz-label="${id}"]`);
  const promptEl = container.querySelector(`[data-dz-prompt="${id}"]`);
  const input = container.querySelector(`[data-dz-input="${id}"]`);
  const replaceInput = container.querySelector(`[data-dz-replace="${id}"]`);
  const clearBtn = container.querySelector(`[data-dz-clear="${id}"]`);

  if (clearBtn) {
    clearBtn.addEventListener('click', () => onClear());
  }

  if (replaceInput) {
    replaceInput.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (file) onSelect(file);
      e.target.value = '';
    });
  }

  if (label && input) {
    label.addEventListener('dragover', (e) => {
      e.preventDefault();
      label.classList.add('is-dragging');
      if (promptEl) promptEl.textContent = 'Lepaskan untuk mengunggah';
    });
    label.addEventListener('dragleave', () => {
      label.classList.remove('is-dragging');
      if (promptEl) promptEl.textContent = 'Seret file ke sini atau pilih file';
    });
    label.addEventListener('drop', (e) => {
      e.preventDefault();
      label.classList.remove('is-dragging');
      if (promptEl) promptEl.textContent = 'Seret file ke sini atau pilih file';
      const file = e.dataTransfer?.files?.[0];
      if (file) onSelect(file);
    });
    input.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (file) onSelect(file);
      e.target.value = '';
    });
  }
}

/* ==================== FILTER BAR & CHIPS ==================== */
export const LOCATION_CHIPS = [
  { key: 'utama', label: 'Gedung Utama' },
  { key: 'tekno', label: 'Gedung Tekno' },
  { key: 'parkir', label: 'Parkiran' },
  { key: 'kantin', label: 'Kantin' },
];

export const CATEGORY_GROUPS = [
  { key: 'elektronik', label: 'Elektronik' },
  { key: 'kunci', label: 'Kunci' },
  { key: 'ktm', label: 'KTM' },
  { key: 'pribadi', label: 'Pribadi' },
];

export function renderSearchField(id, value) {
  return `
    <div class="search-wrap">
      <label for="${escHtml(id)}" class="sr-only">Cari laporan</label>
      ${icons.search('search-wrap__icon')}
      <input
        id="${escHtml(id)}"
        type="text"
        enterkeyhint="search"
        autocomplete="off"
        value="${escHtml(value)}"
        placeholder="Cari barang atau #FND-014"
        class="search-input"
        data-search-input="${escHtml(id)}"
      />
      <button
        type="button"
        class="search-clear-btn"
        data-search-clear="${escHtml(id)}"
        aria-label="Hapus kata kunci"
        style="display:${value ? 'inline-flex' : 'none'};"
      >
        ${icons.x('icon-16')}
      </button>
    </div>
  `;
}

export function renderLocationChips(value, scope = 'feed') {
  const isPanel = scope === 'feed-desktop' || scope === 'feed-drawer';
  const chips = LOCATION_CHIPS.map((chip) => {
    const active = value === chip.key;
    return `
      <button
        type="button"
        aria-pressed="${active ? 'true' : 'false'}"
        data-loc-chip="${chip.key}"
        data-scope="${scope}"
        class="location-chip filter-chip ${isPanel ? 'filter-chip--grid' : ''} ${active ? 'is-active' : ''}"
      >
        ${active ? icons.check('icon-12') : ''}
        <span class="truncate">${chip.label}</span>
      </button>
    `;
  }).join('');
  return `<div role="group" aria-label="Lokasi kampus" class="${isPanel ? 'chip-grid-2' : 'chip-group'}">${chips}</div>`;
}

export function renderCategoryToggles(groups, scope = 'feed') {
  const isPanel = scope === 'feed-desktop' || scope === 'feed-drawer';
  const btns = CATEGORY_GROUPS.map((g) => {
    const active = groups.includes(g.key);
    return `
      <button
        type="button"
        aria-pressed="${active ? 'true' : 'false'}"
        data-cat-chip="${g.key}"
        data-scope="${scope}"
        class="category-toggle filter-chip ${isPanel ? 'filter-chip--grid' : ''} ${active ? 'is-active' : ''}"
      >
        ${active ? icons.check('icon-12') : ''}
        <span class="truncate">${g.label}</span>
      </button>
    `;
  }).join('');
  return `<div role="group" aria-label="Kategori barang" class="${isPanel ? 'chip-grid-2' : 'chip-group'}">${btns}</div>`;
}

export function renderFilterBar({ idPrefix = 'feed', location, groups, query, hasFilter }) {
  return `
    <div class="filter-bar">
      <div class="filter-bar__search">
        ${renderSearchField(`${idPrefix}-search`, query)}
      </div>
      ${renderLocationChips(location, idPrefix)}
      ${renderCategoryToggles(groups, idPrefix)}
      ${
        hasFilter
          ? `<button type="button" data-filter-reset="${idPrefix}" class="text-link-btn ml-auto">Reset</button>`
          : ''
      }
    </div>
  `;
}

/* ==================== ITEM CARD & FEED STATES ==================== */
export function renderItemCard(item) {
  const waHref = `https://wa.me/${ADMIN_WA_NUMBER}?text=${encodeURIComponent(
    `Halo Petugas FindIt, saya ingin menanyakan laporan #${item.kode_laporan} "${item.nama_barang}" di ${item.lokasi}.`
  )}`;
  const fotoUrl = resolveMediaUrl(item.foto);

  return `
    <article class="item-card" data-item-id="${item.id_laporan}">
      <div class="item-card__media">
        <img src="${escHtml(fotoUrl)}" alt="${escHtml(item.nama_barang)}" loading="lazy" ${IMG_FALLBACK_ATTR} class="item-card__img" />
      </div>

      <div class="item-card__meta-row">
        <button
          type="button"
          class="font-mono-id item-card__copy-id"
          data-copy-id="${escHtml(item.kode_laporan)}"
          aria-label="Salin ID ${escHtml(item.kode_laporan)}"
        >
          <span>#${escHtml(item.kode_laporan)}</span>
          <span class="item-card__copy-icon" data-copy-icon>${icons.copy('icon-12')}</span>
        </button>
        <time datetime="${escHtml(item.dibuat)}" class="meta-mono">
          ${escHtml(formatRelativeTimeID(item.dibuat, item.tanggal))}
        </time>
      </div>

      <h3 class="item-card__title">${escHtml(item.nama_barang)}</h3>

      <p class="item-card__loc" title="${escHtml(item.lokasi)}">
        ${icons.mapPin('icon-12')}
        <span class="truncate">${escHtml(item.lokasi)}</span>
      </p>

      <p class="item-card__desc">${escHtml(item.ciri)}</p>

      <div class="item-card__badges">
        ${renderTipeBadge(item.tipe)}
        ${renderCaseStatusBadge(item.status)}
        ${item.verifikasi !== 'Valid' ? renderVerifBadge(item.verifikasi) : ''}
      </div>

      <div class="item-card__footer">
        <button
          type="button"
          class="card-link"
          data-inspect-id="${item.id_laporan}"
          aria-label="Detail & Info: ${escHtml(item.nama_barang)}"
        >
          <span>Detail &amp; Info</span>
          <span class="card-link__arrow">${icons.arrowRight('icon-14')}</span>
        </button>
        <a
          href="${escHtml(waHref)}"
          target="_blank"
          rel="noopener noreferrer"
          class="wa-handoff"
          aria-label="Tanya petugas via WhatsApp tentang #${escHtml(item.kode_laporan)}"
          title="WhatsApp petugas"
        >
          ${icons.messageCircle('icon-14')}
        </a>
      </div>
    </article>
  `;
}

export function bindItemCards(root, onInspect) {
  root.querySelectorAll('[data-inspect-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = Number(btn.getAttribute('data-inspect-id'));
      if (id) onInspect(id);
    });
  });

  root.querySelectorAll('[data-copy-id]').forEach((btn) => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const code = btn.getAttribute('data-copy-id');
      try {
        await navigator.clipboard?.writeText(`#${code}`);
      } catch {
        // clipboard unavailable
      }
      btn.setAttribute('aria-label', `ID ${code} tersalin`);
      const iconSpan = btn.querySelector('[data-copy-icon]');
      if (iconSpan) {
        iconSpan.style.opacity = '1';
        iconSpan.innerHTML = icons.check('icon-14');
      }
      window.setTimeout(() => {
        btn.setAttribute('aria-label', `Salin ID ${code}`);
        if (iconSpan) {
          iconSpan.style.opacity = '';
          iconSpan.innerHTML = icons.copy('icon-14');
        }
      }, 1600);
    });
  });
}

export function renderSkeletonCard() {
  return `
    <div aria-hidden="true" class="skeleton-card">
      <div class="skeleton" style="width:100%;aspect-ratio:16/10;border-radius:12px;"></div>
      <div class="flex items-center justify-between">
        <div class="skeleton rounded-full" style="height:12px;width:62px;"></div>
        <div class="skeleton rounded-full" style="height:12px;width:72px;"></div>
      </div>
      <div class="flex-col gap-1-5">
        <div class="skeleton rounded-lg" style="height:16px;width:86%;"></div>
        <div class="skeleton rounded-lg" style="height:16px;width:54%;"></div>
      </div>
      <div class="skeleton rounded-full" style="height:24px;width:64%;"></div>
      <div class="flex-col gap-1">
        <div class="skeleton rounded-lg" style="height:11px;width:100%;"></div>
        <div class="skeleton rounded-lg" style="height:11px;width:72%;"></div>
      </div>
      <div class="flex items-center gap-2">
        <div class="skeleton rounded-full" style="height:24px;width:58px;"></div>
        <div class="skeleton rounded-full" style="height:24px;width:52px;"></div>
      </div>
      <div class="flex items-center justify-between mt-auto border-t pt-3">
        <div class="skeleton rounded-full" style="height:16px;width:96px;"></div>
        <div class="skeleton rounded-full" style="height:32px;width:32px;"></div>
      </div>
    </div>
  `;
}

export function renderEmptyState({ compact = false, showReset = true } = {}) {
  const emptyImg = resolveMediaUrl('assets/images/clay/empty-magnifier.jpg');
  return `
    <div class="empty-state ${compact ? 'empty-state--compact' : ''}">
      <div class="empty-state__frame">
        <img src="${escHtml(emptyImg)}" alt="Tidak ada laporan cocok" ${IMG_FALLBACK_ATTR} />
      </div>
      <div class="flex-col items-center gap-1">
        <p class="meta-mono uppercase-track">0 hasil</p>
        <h2 class="font-display font-bold tracking-editorial text-ink ${compact ? 'text-lg' : 'text-xl'}">
          Belum ada laporan yang cocok
        </h2>
        <p class="text-sm leading-6 text-muted" style="max-width:24rem;">
          Coba ubah kata kunci atau bersihkan pilihan lokasi dan kategori.
        </p>
      </div>
      ${
        showReset
          ? `<button type="button" data-empty-reset class="secondary-btn px-5 text-sm">Reset Filter</button>`
          : ''
      }
    </div>
  `;
}
