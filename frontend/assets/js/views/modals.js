// SuccessModal, ConfirmDialog, and ToastContainer views

import { icons } from '../icons.js';
import { escHtml } from '../printDocs.js';

let successEscHandler = null;
let confirmEscHandler = null;

export function renderSuccessModal(modal) {
  if (!modal || !modal.open) return '';

  return `
    <div class="modal-claim modal-backdrop" role="dialog" aria-modal="true" data-success-modal>
      <div class="app-card modal-card text-center">
        <button
          type="button"
          data-success-close
          class="icon-btn icon-btn-hairline"
          style="position:absolute;top:12px;right:12px;"
          aria-label="Tutup"
        >
          ${icons.x('icon-16')}
        </button>

        <div class="success-badge-img-box" aria-hidden="true">
          ${icons.checkCircle2('icon-24 text-emerald-icon')}
        </div>

        <div class="mt-4 inline-flex items-center gap-1-5 rounded-lg px-3 modal-success-pill">
          ${icons.checkCircle2('icon-14')}
          <span>${modal.mode === 'claim' ? 'Klaim Terverifikasi Siap Dikirim' : 'Laporan Berhasil Dicatat'}</span>
        </div>

        <h3 class="mt-3 font-display text-xl font-bold leading-7 text-ink">
          ${modal.mode === 'claim' ? 'Permintaan Klaim Diproses' : 'Laporan Masuk ke Sistem'}
        </h3>
        <p class="mt-2 text-sm leading-6 text-ink">${escHtml(modal.subtitle)}</p>

        <div class="success-tracking-box">
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-semibold uppercase-track text-ink">ID Pelacakan Laporan</span>
            <button type="button" data-success-copy class="copy-pill-btn">
              <span data-success-copy-icon>${icons.copy('icon-14')}</span>
              <span data-success-copy-label>Salin</span>
            </button>
          </div>
          <div class="mt-2 flex items-baseline justify-between gap-2">
            <span class="font-mono-id text-xl font-bold tracking-tight text-ink">#${escHtml(modal.trackingCode)}</span>
            <span class="truncate text-xs font-medium text-ink">${escHtml(modal.itemName)}</span>
          </div>
        </div>

        <div class="mt-6 flex flex-col gap-3 sm-row">
          ${
            modal.waUrl
              ? `<button type="button" data-success-wa class="primary-btn flex-1 px-4 text-sm">
                  ${icons.externalLink('icon-16')}
                  <span>Buka WhatsApp Petugas</span>
                </button>`
              : ''
          }
          <button type="button" data-success-close class="primary-btn flex-1 px-4 text-sm">
            Selesai
          </button>
        </div>
      </div>
    </div>
  `;
}

export function bindSuccessModal(container, modal, handlers) {
  if (successEscHandler) {
    window.removeEventListener('keydown', successEscHandler);
    successEscHandler = null;
  }
  if (!modal || !modal.open) return;

  successEscHandler = (e) => {
    if (e.key === 'Escape') {
      e.stopImmediatePropagation();
      handlers.onClose();
    }
  };
  window.addEventListener('keydown', successEscHandler, true);

  const backdrop = container.querySelector('[data-success-modal]');
  if (backdrop) {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) handlers.onClose();
    });
  }

  container.querySelectorAll('[data-success-close]').forEach((btn) => {
    btn.addEventListener('click', () => handlers.onClose());
  });

  const waBtn = container.querySelector('[data-success-wa]');
  if (waBtn && modal.waUrl) {
    waBtn.addEventListener('click', () => {
      window.open(modal.waUrl, '_blank', 'noopener,noreferrer');
    });
  }

  const copyBtn = container.querySelector('[data-success-copy]');
  if (copyBtn) {
    copyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard?.writeText(modal.trackingCode);
      } catch {
        // ignore
      }
      const iconEl = copyBtn.querySelector('[data-success-copy-icon]');
      const labelEl = copyBtn.querySelector('[data-success-copy-label]');
      if (iconEl) iconEl.innerHTML = icons.check('icon-14 text-emerald-icon');
      if (labelEl) labelEl.textContent = 'Tersalin';
      window.setTimeout(() => {
        if (iconEl) iconEl.innerHTML = icons.copy('icon-14');
        if (labelEl) labelEl.textContent = 'Salin';
      }, 1800);
    });
  }
}

export function renderConfirmDialog(confirmState) {
  if (!confirmState || !confirmState.open) return '';

  return `
    <div class="modal-backdrop" role="dialog" aria-modal="true" data-confirm-modal>
      <div class="app-card modal-card">
        <div class="flex items-start justify-between gap-4">
          <div class="confirm-icon-box">
            ${icons.alertTriangle('icon-20')}
          </div>
          <button type="button" data-confirm-cancel class="icon-btn icon-btn-hairline" aria-label="Tutup dialog">
            ${icons.x('icon-16')}
          </button>
        </div>

        <h3 class="mt-4 font-display text-lg font-bold leading-6 text-ink">${escHtml(confirmState.title)}</h3>
        <p class="mt-2 text-sm leading-6 text-ink">${escHtml(confirmState.description)}</p>

        <div class="mt-6 flex flex-col gap-3 sm-row sm-justify-end">
          <button type="button" data-confirm-cancel class="secondary-btn px-4 text-sm">
            Batal
          </button>
          <button type="button" data-confirm-ok class="danger-solid-btn">
            ${escHtml(confirmState.confirmLabel || 'Ya, Hapus')}
          </button>
        </div>
      </div>
    </div>
  `;
}

export function bindConfirmDialog(container, confirmState, handlers) {
  if (confirmEscHandler) {
    window.removeEventListener('keydown', confirmEscHandler);
    confirmEscHandler = null;
  }
  if (!confirmState || !confirmState.open) return;

  confirmEscHandler = (e) => {
    if (e.key === 'Escape') {
      e.stopImmediatePropagation();
      handlers.onCancel();
    }
  };
  window.addEventListener('keydown', confirmEscHandler, true);

  const backdrop = container.querySelector('[data-confirm-modal]');
  if (backdrop) {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) handlers.onCancel();
    });
  }

  container.querySelectorAll('[data-confirm-cancel]').forEach((btn) => {
    btn.addEventListener('click', () => handlers.onCancel());
  });
  const okBtn = container.querySelector('[data-confirm-ok]');
  if (okBtn) okBtn.addEventListener('click', () => handlers.onConfirm());
}

export function renderToasts(toasts) {
  if (!toasts || toasts.length === 0) return '';

  const items = toasts
    .map((t) => {
      const tone = t.type === 'ok' ? 'toast-item--ok' : t.type === 'err' ? 'toast-item--err' : 'toast-item--info';
      const icon =
        t.type === 'ok'
          ? icons.checkCircle2('icon-20 text-emerald-icon')
          : t.type === 'err'
            ? icons.alertCircle('icon-20 text-rose-err')
            : icons.info('icon-20 text-ink');

      return `
        <div role="status" class="toast-item ${tone}">
          ${icon}
          <p class="flex-1 text-sm font-medium leading-5">${escHtml(t.message)}</p>
          <button
            type="button"
            data-toast-dismiss="${t.id}"
            class="icon-btn"
            style="width:32px;height:32px;"
            aria-label="Tutup notifikasi"
          >
            ${icons.x('icon-16')}
          </button>
        </div>
      `;
    })
    .join('');

  return `<div aria-live="polite" class="no-print toast-stack">${items}</div>`;
}

export function bindToasts(container, onDismiss) {
  container.querySelectorAll('[data-toast-dismiss]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = Number(btn.getAttribute('data-toast-dismiss'));
      if (id) onDismiss(id);
    });
  });
}
