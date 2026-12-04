// Social-App Inspired Account Settings (Pengaturan Akun)
// Tabs: Profil Saya (IG/FB style), Keamanan Akun (Password), Tampilan & Background Studio

import { resolveMediaUrl } from '../api.js';
import { icons } from '../icons.js';
import { escHtml } from '../printDocs.js';
import { isValidEmail, isValidIndoPhone } from '../state.js';
import { renderAvatarContent } from '../ui.js';
import {
  BG_PRESETS,
  COLOR_SWATCHES,
  applyBackgroundPref,
  compressWallpaperFile,
  loadBackgroundPref,
  resetBackgroundPref,
  saveBackgroundPref,
} from '../themeBg.js';

const SETTINGS_TABS = [
  { key: 'profil', label: 'Profil Saya', desc: 'Foto, nama & kontak', icon: 'user' },
  { key: 'keamanan', label: 'Keamanan Akun', desc: 'Ubah kata sandi', icon: 'lock' },
  { key: 'tampilan', label: 'Tampilan & Background', desc: 'Tema & wallpaper live', icon: 'palette' },
];

const settingsDraft = {
  tab: 'profil',
  userKey: null,
  nama: '',
  nohp: '',
  email: '',
  avatarPreview: null,
  avatarFile: null,
  avatarRemoved: false,
  savingProfile: false,
  pw: { currentPassword: '', newPassword: '', confirmPassword: '' },
  showPw: { current: false, next: false, confirm: false },
  savingPw: false,
  pwError: '',
};

export function resetSettingsDraft() {
  settingsDraft.userKey = null;
  settingsDraft.avatarFile = null;
  settingsDraft.avatarRemoved = false;
  settingsDraft.pw = { currentPassword: '', newPassword: '', confirmPassword: '' };
  settingsDraft.pwError = '';
}

function syncProfileDraft(session) {
  if (!session) return;
  const key = `${session.id}-${session.nama}-${session.nohp}-${session.email}-${session.avatar_url || ''}`;
  if (settingsDraft.userKey === key) return;
  settingsDraft.userKey = key;
  settingsDraft.nama = session.nama || '';
  settingsDraft.nohp = session.nohp || '';
  settingsDraft.email = session.email || '';
  settingsDraft.avatarPreview = session.avatar_url ? resolveMediaUrl(session.avatar_url) : null;
  settingsDraft.avatarFile = null;
  settingsDraft.avatarRemoved = false;
}

function renderAvatarVisual(previewUrl, nama) {
  return renderAvatarContent(previewUrl, nama, {
    imgClass: 'settings-avatar__img',
    initialClass: 'settings-avatar__initial',
    maxInitials: 2,
  });
}

function renderProfilTab(state) {
  const session = state.session;
  const isAdmin = session.role === 'admin';
  const myReportsCount = (state.allReports || []).filter((r) => r.pelapor?.nim === session.nim).length;
  const myClaimsCount = (state.claims || []).filter((c) => c.nim === session.nim).length;

  return `
    <div class="flex-col gap-6" data-settings-panel="profil">
      <div class="settings-profile-banner">
        <div class="settings-avatar-wrap">
          <div class="settings-avatar" data-settings-avatar-box>
            ${renderAvatarVisual(settingsDraft.avatarPreview, settingsDraft.nama || session.nama)}
          </div>
          <label for="settings-avatar-input" class="settings-avatar-trigger" title="Ganti foto profil">
            ${icons.camera('icon-12')}
            <span>Ganti Foto</span>
            <input id="settings-avatar-input" type="file" accept="image/jpeg,image/png,image/webp" class="sr-only" />
          </label>
        </div>

        <div class="min-w-0 flex-1">
          <div class="flex flex-wrap items-center gap-2">
            <h2 class="font-display text-xl font-bold tracking-editorial text-ink">${escHtml(session.nama)}</h2>
            <span class="badge-status ${isAdmin ? 'badge-amber' : 'badge-neutral'} font-mono-id">
              ${isAdmin ? 'Admin · Pos Keamanan' : 'Mahasiswa'}
            </span>
          </div>
          <p class="meta-mono mt-1">
            ${isAdmin ? 'NIP' : 'NIM'} <span class="text-ink">${escHtml(session.nim)}</span> · ${escHtml(session.email)}
          </p>
          <div class="settings-activity-stats">
            <div class="settings-stat-chip">
              <strong class="font-mono-id text-ink">${myReportsCount}</strong>
              <span>Laporan Dibuat</span>
            </div>
            <div class="settings-stat-chip">
              <strong class="font-mono-id text-ink">${myClaimsCount}</strong>
              <span>Klaim Diajukan</span>
            </div>
            ${
              settingsDraft.avatarPreview
                ? `<button type="button" data-settings-remove-avatar class="text-link-btn text-xs" style="min-height:28px;">Hapus Foto</button>`
                : ''
            }
          </div>
        </div>
      </div>

      <form id="settings-profile-form" novalidate class="flex-col gap-5">
        <div class="grid-2-sm" style="gap:16px;">
          <div class="flex-col gap-1-5">
            <label for="sp-nama" class="text-xs font-bold text-ink">Nama Lengkap *</label>
            <input
              id="sp-nama"
              type="text"
              value="${escHtml(settingsDraft.nama)}"
              placeholder="Nama lengkap sesuai KTM/NIP"
              class="field-input"
              required
            />
            <div data-sp-err="nama"></div>
          </div>

          <div class="flex-col gap-1-5">
            <label for="sp-nim" class="text-xs font-bold text-ink">${isAdmin ? 'NIP Petugas' : 'NIM Mahasiswa'}</label>
            <input
              id="sp-nim"
              type="text"
              value="${escHtml(session.nim)}"
              readonly
              disabled
              class="field-input font-mono-id field-input--readonly"
            />
          </div>
        </div>

        <div class="grid-2-sm" style="gap:16px;">
          <div class="flex-col gap-1-5">
            <label for="sp-nohp" class="text-xs font-bold text-ink">Nomor HP / WhatsApp *</label>
            <input
              id="sp-nohp"
              type="tel"
              value="${escHtml(settingsDraft.nohp)}"
              placeholder="0812xxxxxxxx"
              class="field-input font-mono-id"
              required
            />
            <div data-sp-err="nohp"></div>
          </div>

          <div class="flex-col gap-1-5">
            <label for="sp-email" class="text-xs font-bold text-ink">Email Polibatam *</label>
            <input
              id="sp-email"
              type="email"
              value="${escHtml(settingsDraft.email)}"
              placeholder="nama@students.polibatam.ac.id"
              class="field-input"
              required
            />
            <div data-sp-err="email"></div>
          </div>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
          <p class="meta-mono">Perubahan nama &amp; nomor HP otomatis tersinkron ke seluruh laporan Anda.</p>
          <button
            type="submit"
            ${settingsDraft.savingProfile ? 'disabled' : ''}
            class="primary-btn px-5 text-sm"
            data-sp-submit
          >
            ${settingsDraft.savingProfile ? 'Menyimpan…' : 'Simpan Perubahan'}
          </button>
        </div>
      </form>
    </div>
  `;
}

function renderKeamananTab() {
  const pwFields = [
    { id: 'pw-current', key: 'currentPassword', toggle: 'current', label: 'Kata Sandi Saat Ini', auto: 'current-password', placeholder: 'Masukkan kata sandi aktif' },
    { id: 'pw-next', key: 'newPassword', toggle: 'next', label: 'Kata Sandi Baru', auto: 'new-password', placeholder: 'Minimal 6 karakter' },
    { id: 'pw-confirm', key: 'confirmPassword', toggle: 'confirm', label: 'Konfirmasi Kata Sandi Baru', auto: 'new-password', placeholder: 'Ulangi kata sandi baru' },
  ];

  return `
    <div class="flex-col gap-5" data-settings-panel="keamanan">
      <div class="border-b pb-4">
        <h2 class="font-display text-lg font-bold text-ink">Keamanan &amp; Kata Sandi</h2>
        <p class="mt-1 text-xs text-muted">
          Gunakan kata sandi minimal 6 karakter untuk melindungi akun FindIt Polibatam Anda.
        </p>
      </div>

      ${
        settingsDraft.pwError
          ? `<p role="alert" class="alert-border-left">${icons.alertCircle('icon-16')}<span>${escHtml(settingsDraft.pwError)}</span></p>`
          : ''
      }

      <form id="settings-password-form" novalidate class="flex-col gap-4" style="max-width:440px;">
        ${pwFields
          .map(
            (f) => `
            <div class="flex-col gap-1-5">
              <label for="${f.id}" class="text-xs font-bold text-ink">${f.label} *</label>
              <div style="position:relative;">
                <input
                  id="${f.id}"
                  type="${settingsDraft.showPw[f.toggle] ? 'text' : 'password'}"
                  autocomplete="${f.auto}"
                  placeholder="${f.placeholder}"
                  value="${escHtml(settingsDraft.pw[f.key])}"
                  data-pw-field="${f.key}"
                  class="field-input"
                  style="padding-right:2.75rem;"
                />
                <button
                  type="button"
                  data-pw-eye="${f.toggle}"
                  data-pw-target="${f.id}"
                  class="pass-eye-btn"
                  aria-label="Tampilkan atau sembunyikan ${f.label}"
                >
                  ${settingsDraft.showPw[f.toggle] ? icons.eyeOff('icon-16') : icons.eye('icon-16')}
                </button>
              </div>
            </div>
          `
          )
          .join('')}

        <div class="pt-2">
          <button type="submit" ${settingsDraft.savingPw ? 'disabled' : ''} class="primary-btn px-5 text-sm">
            ${settingsDraft.savingPw ? 'Memperbarui…' : 'Perbarui Kata Sandi'}
          </button>
        </div>
      </form>
    </div>
  `;
}

function renderTampilanTab() {
  const pref = loadBackgroundPref();
  const usesPhoto = pref.preset === 'campus-polibatam' || (pref.preset === 'custom-image' && pref.customImage);

  return `
    <div class="flex-col gap-6" data-settings-panel="tampilan">
      <div class="flex flex-wrap items-start justify-between gap-3 border-b pb-4">
        <div>
          <h2 class="font-display text-lg font-bold text-ink">Tampilan &amp; Background Studio</h2>
          <p class="mt-1 text-xs text-muted">
            Kustomisasi latar belakang portal secara langsung — perubahan tersimpan otomatis di browser Anda.
          </p>
        </div>
        <button type="button" data-bg-reset class="secondary-btn px-3 text-xs font-semibold">
          ${icons.refreshCw('icon-14')}
          <span>Reset ke Default</span>
        </button>
      </div>

      <div class="flex-col gap-3">
        <p class="filter-panel-label">Preset Desain Latar</p>
        <div class="bg-preset-grid">
          ${BG_PRESETS.map((p) => {
            const active = pref.preset === p.key;
            return `
              <button
                type="button"
                data-bg-preset-btn="${p.key}"
                aria-pressed="${active ? 'true' : 'false'}"
                class="bg-preset-card ${active ? 'is-active' : ''}"
              >
                <span class="bg-preset-card__swatch" style="${p.previewStyle}">
                  ${active ? `<span class="bg-preset-card__check">${icons.check('icon-12')}</span>` : ''}
                </span>
                <span class="bg-preset-card__info">
                  <span class="flex items-center justify-between gap-2">
                    <strong class="text-xs font-bold text-ink">${escHtml(p.name)}</strong>
                    <span class="badge-status badge-neutral" style="height:18px;font-size:10px;padding:0 6px;">${escHtml(p.badge)}</span>
                  </span>
                  <span class="text-xs text-muted">${escHtml(p.desc)}</span>
                </span>
              </button>
            `;
          }).join('')}
        </div>
      </div>

      <div class="grid-2-sm border-t pt-5" style="gap:20px;">
        <div class="flex-col gap-3">
          <p class="filter-panel-label">Upload Background Sendiri</p>
          <div class="bg-upload-card">
            ${
              pref.customImage
                ? `<div class="bg-upload-preview">
                    <img src="${escHtml(pref.customImage)}" alt="Preview background kustom" />
                    <button type="button" data-bg-clear-image class="bg-upload-remove-btn" aria-label="Hapus gambar latar">
                      ${icons.x('icon-14')}
                    </button>
                  </div>`
                : ''
            }
            <label for="bg-custom-file" class="secondary-btn w-full text-xs font-semibold" style="cursor:pointer;">
              ${icons.upload('icon-14')}
              <span>${pref.customImage ? 'Ganti Gambar Wallpaper' : 'Pilih Gambar (JPG / PNG / WEBP)'}</span>
              <input id="bg-custom-file" type="file" accept="image/jpeg,image/png,image/webp" class="sr-only" />
            </label>
            <p class="meta-mono">Maks. 2 MB · Otomatis disesuaikan agar cepat dimuat.</p>
          </div>
        </div>

        <div class="flex-col gap-3">
          <p class="filter-panel-label">Warna Latar Kustom</p>
          <div class="bg-color-box">
            <label for="bg-color-picker" class="bg-color-picker-row">
              <input id="bg-color-picker" type="color" value="${escHtml(pref.customColor || '#F2EFE9')}" class="bg-color-native" />
              <div class="min-w-0 flex-1">
                <p class="text-xs font-bold text-ink">Pilih Warna Bebas</p>
                <p class="meta-mono" data-bg-hex-readout>${escHtml(String(pref.customColor || '#F2EFE9').toUpperCase())}</p>
              </div>
            </label>
            <div class="bg-swatch-row">
              ${COLOR_SWATCHES.map(
                (sw) => `
                <button
                  type="button"
                  data-bg-swatch="${sw.hex}"
                  title="${sw.label} (${sw.hex})"
                  aria-label="Pilih warna ${sw.label}"
                  class="bg-swatch-dot ${pref.preset === 'custom-color' && pref.customColor?.toLowerCase() === sw.hex.toLowerCase() ? 'is-active' : ''}"
                  style="background-color:${sw.hex};"
                ></button>
              `
              ).join('')}
            </div>
          </div>
        </div>
      </div>

      <div class="flex-col gap-4 border-t pt-5">
        <div class="flex items-center justify-between gap-2">
          <p class="filter-panel-label">Slider Kecerahan &amp; Blur Overlay Foto</p>
          <span class="meta-mono">${usesPhoto ? 'Aktif pada wallpaper foto' : 'Pilih preset Foto / Upload gambar untuk melihat efek'}</span>
        </div>

        <div class="grid-2-sm" style="gap:16px;">
          <div class="flex-col gap-1-5">
            <div class="flex items-center justify-between text-xs font-semibold text-ink">
              <label for="bg-opacity-slider">Intensitas Overlay / Dim</label>
              <span class="font-mono-id text-muted" data-bg-opacity-val>${pref.overlayOpacity}%</span>
            </div>
            <input
              id="bg-opacity-slider"
              type="range"
              min="0"
              max="85"
              step="1"
              value="${pref.overlayOpacity}"
              class="bg-range-slider"
            />
          </div>

          <div class="flex-col gap-1-5">
            <div class="flex items-center justify-between text-xs font-semibold text-ink">
              <label for="bg-blur-slider">Kehalusan Blur Foto</label>
              <span class="font-mono-id text-muted" data-bg-blur-val>${pref.overlayBlur}px</span>
            </div>
            <input
              id="bg-blur-slider"
              type="range"
              min="0"
              max="16"
              step="1"
              value="${pref.overlayBlur}"
              class="bg-range-slider"
            />
          </div>
        </div>
      </div>
    </div>
  `;
}

export function renderAccountSettings(state) {
  const session = state.session;
  if (!session) return '';
  syncProfileDraft(session);

  let panelHtml = '';
  if (settingsDraft.tab === 'keamanan') panelHtml = renderKeamananTab();
  else if (settingsDraft.tab === 'tampilan') panelHtml = renderTampilanTab();
  else panelHtml = renderProfilTab(state);

  return `
    <div class="page-container settings-wrap" data-settings-root>
      <div class="settings-top-head">
        <button type="button" data-settings-back class="text-link-plain w-fit">
          ${icons.arrowLeft('icon-16')}
          <span>Kembali ke Katalog</span>
        </button>
        <div class="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h1 class="font-display text-2xl font-extrabold tracking-editorial text-ink">Pengaturan Akun</h1>
            <p class="text-sm text-muted mt-1">Perbarui profil, ganti kata sandi, dan sesuaikan tema atau latar belakang situs secara langsung.</p>
          </div>
          <p class="meta-mono">Profil · Keamanan · Tampilan Personal</p>
        </div>
      </div>

      <div class="settings-grid">
        <aside aria-label="Navigasi pengaturan" class="settings-nav-card app-card">
          <nav class="settings-nav-list">
            ${SETTINGS_TABS.map((t) => {
              const active = settingsDraft.tab === t.key;
              return `
                <button
                  type="button"
                  data-settings-tab="${t.key}"
                  ${active ? 'aria-current="page"' : ''}
                  class="settings-nav-btn ${active ? 'is-active' : ''}"
                >
                  <span class="settings-nav-btn__icon">${icons[t.icon]('icon-16')}</span>
                  <span class="min-w-0 flex-1 text-left">
                    <span class="block text-sm font-semibold leading-5">${t.label}</span>
                    <span class="settings-nav-btn__desc">${t.desc}</span>
                  </span>
                </button>
              `;
            }).join('')}
          </nav>
        </aside>

        <section class="settings-content-card app-card">
          ${panelHtml}
        </section>
      </div>
    </div>
  `;
}

export function bindAccountSettings(container, state, handlers) {
  const root = container.querySelector('[data-settings-root]');
  if (!root) return;

  const rerender = () => {
    container.innerHTML = renderAccountSettings(state);
    bindAccountSettings(container, state, handlers);
  };

  const backBtn = root.querySelector('[data-settings-back]');
  if (backBtn) backBtn.addEventListener('click', () => handlers.onBack());

  root.querySelectorAll('[data-settings-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextTab = btn.getAttribute('data-settings-tab');
      if (settingsDraft.tab === nextTab) return;
      settingsDraft.tab = nextTab;
      settingsDraft.pwError = '';
      rerender();
    });
  });

  /* ---- TAB 1: PROFIL SAYA ---- */
  if (settingsDraft.tab === 'profil') {
    const namaInp = root.querySelector('#sp-nama');
    const nohpInp = root.querySelector('#sp-nohp');
    const emailInp = root.querySelector('#sp-email');

    const setSpErr = (key, inp, msg) => {
      const slot = root.querySelector(`[data-sp-err="${key}"]`);
      if (inp) {
        if (msg) inp.setAttribute('aria-invalid', 'true');
        else inp.removeAttribute('aria-invalid');
      }
      if (slot) {
        slot.innerHTML = msg
          ? `<p class="field-error">${icons.alertCircle('icon-14')}<span>${escHtml(msg)}</span></p>`
          : '';
      }
      return !msg;
    };

    const validateSpField = (key) => {
      if (key === 'nama') {
        return setSpErr('nama', namaInp, settingsDraft.nama.trim().length < 2 ? 'Nama lengkap wajib diisi (minimal 2 karakter).' : '');
      }
      if (key === 'nohp') {
        const val = settingsDraft.nohp.trim();
        const msg = !val
          ? 'Nomor HP / WhatsApp wajib diisi.'
          : !isValidIndoPhone(val)
            ? 'Gunakan format nomor HP Indonesia (08xx / 628xx, 10–14 digit).'
            : '';
        return setSpErr('nohp', nohpInp, msg);
      }
      if (key === 'email') {
        const val = settingsDraft.email.trim();
        const msg = !val
          ? 'Email Polibatam wajib diisi.'
          : !isValidEmail(val)
            ? 'Format alamat email tidak valid.'
            : '';
        return setSpErr('email', emailInp, msg);
      }
      return true;
    };

    if (namaInp) {
      namaInp.addEventListener('input', (e) => {
        settingsDraft.nama = e.target.value;
        if (namaInp.getAttribute('aria-invalid') === 'true') validateSpField('nama');
      });
      namaInp.addEventListener('blur', () => validateSpField('nama'));
    }
    if (nohpInp) {
      nohpInp.addEventListener('input', (e) => {
        settingsDraft.nohp = e.target.value;
        if (nohpInp.getAttribute('aria-invalid') === 'true') validateSpField('nohp');
      });
      nohpInp.addEventListener('blur', () => validateSpField('nohp'));
    }
    if (emailInp) {
      emailInp.addEventListener('input', (e) => {
        settingsDraft.email = e.target.value;
        if (emailInp.getAttribute('aria-invalid') === 'true') validateSpField('email');
      });
      emailInp.addEventListener('blur', () => validateSpField('email'));
    }

    const avatarInp = root.querySelector('#settings-avatar-input');
    if (avatarInp) {
      avatarInp.addEventListener('change', (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const validExt = /\.(jpe?g|png|webp)$/i.test(file.name);
        const validMime = ['image/jpeg', 'image/png', 'image/webp'].includes(file.type);
        if (!validExt && !validMime) {
          handlers.onNotify('Format avatar harus JPG, PNG, atau WEBP.', 'err');
          return;
        }
        if (file.size > 2 * 1024 * 1024) {
          handlers.onNotify('Ukuran foto profil maksimal 2 MB.', 'err');
          return;
        }
        settingsDraft.avatarFile = file;
        settingsDraft.avatarRemoved = false;
        const reader = new FileReader();
        reader.onload = () => {
          settingsDraft.avatarPreview = String(reader.result);
          rerender();
        };
        reader.readAsDataURL(file);
        e.target.value = '';
      });
    }

    const removeAvatarBtn = root.querySelector('[data-settings-remove-avatar]');
    if (removeAvatarBtn) {
      removeAvatarBtn.addEventListener('click', () => {
        settingsDraft.avatarFile = null;
        settingsDraft.avatarPreview = null;
        settingsDraft.avatarRemoved = true;
        rerender();
      });
    }

    const form = root.querySelector('#settings-profile-form');
    if (form) {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (settingsDraft.savingProfile) return;
        const okNama = validateSpField('nama');
        const okNohp = validateSpField('nohp');
        const okEmail = validateSpField('email');
        if (!okNama) return namaInp?.focus();
        if (!okNohp) return nohpInp?.focus();
        if (!okEmail) return emailInp?.focus();

        const fd = new FormData();
        fd.append('nama', settingsDraft.nama.trim());
        fd.append('nohp', settingsDraft.nohp.trim());
        fd.append('email', settingsDraft.email.trim());
        if (settingsDraft.avatarFile) fd.append('avatar', settingsDraft.avatarFile);
        if (settingsDraft.avatarRemoved) fd.append('remove_avatar', 'true');

        settingsDraft.savingProfile = true;
        rerender();
        const ok = await handlers.onUpdateProfile(fd);
        settingsDraft.savingProfile = false;
        if (ok) {
          settingsDraft.userKey = null;
          settingsDraft.avatarFile = null;
          settingsDraft.avatarRemoved = false;
        }
        rerender();
      });
    }
    return;
  }

  /* ---- TAB 2: KEAMANAN AKUN ---- */
  if (settingsDraft.tab === 'keamanan') {
    root.querySelectorAll('[data-pw-field]').forEach((inp) => {
      inp.addEventListener('input', (e) => {
        const key = inp.getAttribute('data-pw-field');
        settingsDraft.pw[key] = e.target.value;
        if (settingsDraft.pwError) settingsDraft.pwError = '';
      });
    });

    root.querySelectorAll('[data-pw-eye]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-pw-eye');
        const targetId = btn.getAttribute('data-pw-target');
        settingsDraft.showPw[key] = !settingsDraft.showPw[key];
        const inp = root.querySelector(`#${targetId}`);
        if (inp) inp.type = settingsDraft.showPw[key] ? 'text' : 'password';
        btn.innerHTML = settingsDraft.showPw[key] ? icons.eyeOff('icon-16') : icons.eye('icon-16');
      });
    });

    const pwForm = root.querySelector('#settings-password-form');
    if (pwForm) {
      pwForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const { currentPassword, newPassword, confirmPassword } = settingsDraft.pw;
        if (!currentPassword || !newPassword || !confirmPassword) {
          settingsDraft.pwError = 'Semua kolom kata sandi wajib diisi.';
          rerender();
          return;
        }
        if (newPassword.length < 6) {
          settingsDraft.pwError = 'Kata sandi baru minimal 6 karakter.';
          rerender();
          return;
        }
        if (newPassword !== confirmPassword) {
          settingsDraft.pwError = 'Konfirmasi kata sandi baru tidak cocok.';
          rerender();
          return;
        }

        settingsDraft.savingPw = true;
        settingsDraft.pwError = '';
        rerender();

        const res = await handlers.onUpdatePassword({ currentPassword, newPassword, confirmPassword });
        settingsDraft.savingPw = false;
        if (res.ok) {
          settingsDraft.pw = { currentPassword: '', newPassword: '', confirmPassword: '' };
        } else {
          settingsDraft.pwError = res.message || 'Gagal memperbarui kata sandi.';
        }
        rerender();
      });
    }
    return;
  }

  /* ---- TAB 3: TAMPILAN & BACKGROUND STUDIO ---- */
  root.querySelectorAll('[data-bg-preset-btn]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextPreset = btn.getAttribute('data-bg-preset-btn');
      const pref = loadBackgroundPref();
      const saved = saveBackgroundPref({ ...pref, preset: nextPreset });
      if (saved.ok) {
        applyBackgroundPref(saved.pref);
        rerender();
        handlers.onNotify('Tampilan background berhasil diperbarui.', 'ok');
      }
    });
  });

  const colorPicker = root.querySelector('#bg-color-picker');
  const hexReadout = root.querySelector('[data-bg-hex-readout]');
  if (colorPicker) {
    colorPicker.addEventListener('input', (e) => {
      const hex = e.target.value;
      if (hexReadout) hexReadout.textContent = hex.toUpperCase();
      const pref = loadBackgroundPref();
      const saved = saveBackgroundPref({ ...pref, preset: 'custom-color', customColor: hex });
      if (saved.ok) applyBackgroundPref(saved.pref);
    });
    colorPicker.addEventListener('change', () => rerender());
  }

  root.querySelectorAll('[data-bg-swatch]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const hex = btn.getAttribute('data-bg-swatch');
      const pref = loadBackgroundPref();
      const saved = saveBackgroundPref({ ...pref, preset: 'custom-color', customColor: hex });
      if (saved.ok) {
        applyBackgroundPref(saved.pref);
        rerender();
      }
    });
  });

  const fileInput = root.querySelector('#bg-custom-file');
  if (fileInput) {
    fileInput.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const validExt = /\.(jpe?g|png|webp)$/i.test(file.name);
      const validMime = ['image/jpeg', 'image/png', 'image/webp'].includes(file.type);
      if (!validExt && !validMime) {
        handlers.onNotify('Gunakan file gambar JPG, PNG, atau WEBP.', 'err');
        return;
      }
      if (file.size > 2 * 1024 * 1024) {
        handlers.onNotify('Ukuran gambar wallpaper maksimal 2 MB.', 'err');
        return;
      }
      try {
        const compressed = await compressWallpaperFile(file);
        const pref = loadBackgroundPref();
        const saved = saveBackgroundPref({ ...pref, preset: 'custom-image', customImage: compressed });
        if (!saved.ok) {
          handlers.onNotify(saved.message, 'err');
          return;
        }
        applyBackgroundPref(saved.pref);
        rerender();
        handlers.onNotify('Background foto kustom berhasil diterapkan.', 'ok');
      } catch (err) {
        handlers.onNotify(err.message || 'Gagal memuat gambar.', 'err');
      } finally {
        e.target.value = '';
      }
    });
  }

  const clearImgBtn = root.querySelector('[data-bg-clear-image]');
  if (clearImgBtn) {
    clearImgBtn.addEventListener('click', () => {
      const pref = loadBackgroundPref();
      const saved = saveBackgroundPref({
        ...pref,
        preset: pref.preset === 'custom-image' ? 'stone-dot' : pref.preset,
        customImage: '',
      });
      if (saved.ok) {
        applyBackgroundPref(saved.pref);
        rerender();
        handlers.onNotify('Gambar latar kustom dihapus.', 'info');
      }
    });
  }

  const opSlider = root.querySelector('#bg-opacity-slider');
  const opVal = root.querySelector('[data-bg-opacity-val]');
  if (opSlider) {
    opSlider.addEventListener('input', (e) => {
      const v = Number(e.target.value);
      if (opVal) opVal.textContent = `${v}%`;
      const pref = loadBackgroundPref();
      const saved = saveBackgroundPref({ ...pref, overlayOpacity: v });
      if (saved.ok) applyBackgroundPref(saved.pref);
    });
  }

  const blurSlider = root.querySelector('#bg-blur-slider');
  const blurVal = root.querySelector('[data-bg-blur-val]');
  if (blurSlider) {
    blurSlider.addEventListener('input', (e) => {
      const v = Number(e.target.value);
      if (blurVal) blurVal.textContent = `${v}px`;
      const pref = loadBackgroundPref();
      const saved = saveBackgroundPref({ ...pref, overlayBlur: v });
      if (saved.ok) applyBackgroundPref(saved.pref);
    });
  }

  const resetBgBtn = root.querySelector('[data-bg-reset]');
  if (resetBgBtn) {
    resetBgBtn.addEventListener('click', () => {
      resetBackgroundPref();
      rerender();
      handlers.onNotify('Background dikembalikan ke Stone Dot-Grid default.', 'info');
    });
  }
}
