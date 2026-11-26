// Split-screen LoginPage (Mahasiswa NIM vs Admin/Keamanan NIP/Email + Registration)

import { icons } from '../icons.js';
import { escHtml } from '../printDocs.js';
import { formatRelativeTimeID } from '../state.js';

const ROLES = [
  { key: 'mahasiswa', label: 'Mahasiswa', id: 'NIM' },
  { key: 'admin', label: 'Admin / Keamanan', id: 'NIP' },
];

const DEMO = {
  mahasiswa: { credential: '33126057', password: 'mhs123' },
  admin: { credential: 'security@polibatam.ac.id', password: 'admin123' },
};

const loginDraft = {
  role: 'mahasiswa',
  mode: 'login',
  credential: '',
  password: '',
  showPassword: false,
  errors: {},
  reg: { nama: '', nim: '', nohp: '', email: '', password: '' },
};

export function syncLoginRole(initialRole) {
  if (loginDraft.role !== initialRole) {
    loginDraft.role = initialRole;
    loginDraft.mode = 'login';
    loginDraft.credential = '';
    loginDraft.password = '';
    loginDraft.errors = {};
  }
}

export function renderLoginPage(state) {
  const reports = state.allReports || [];
  const claims = state.claims || [];
  const redirectPath = state.redirectPath;
  const redirecting = redirectPath !== null;
  const isAdmin = loginDraft.role === 'admin';

  const resolved = reports
    .filter((r) => r.status === 'Dikembalikan' || r.status === 'Ditutup' || r.status === 'Cocok/Ditemukan')
    .slice(0, 3);
  const kembali = reports.filter((r) => r.status === 'Dikembalikan').length;
  const aktif = reports.filter((r) => r.status === 'Aktif').length;
  const diproses = Math.max(
    state.pendingClaimsCount || 0,
    claims.filter((c) => (c.status || 'Menunggu') === 'Menunggu').length
  );

  const fieldErr = (id, msg) =>
    msg
      ? `<p id="${id}-error" class="field-error">${icons.alertCircle('icon-16')}<span>${escHtml(msg)}</span></p>`
      : '';

  return `
    <div class="login-page" data-login-root>
      <section class="login-editorial">
        <div class="flex items-center justify-between gap-4">
          <button type="button" data-login-back class="text-link-plain">
            ${icons.arrowLeft('icon-16')}
            <span>Kembali ke feed</span>
          </button>
          <p class="meta-mono hidden-xs uppercase-wide">Politeknik Negeri Batam</p>
        </div>

        <div class="flex-col gap-8">
          <h1 class="login-brand-hero">FindIt.</h1>
          <p class="text-lg leading-8 text-muted" style="max-width:28rem;">
            Satu pintu untuk barang hilang dan temuan di kampus — diverifikasi langsung oleh Pos Keamanan.
          </p>
          <div class="font-mono-id flex-col gap-1 text-sm text-ink">
            <p>${kembali} Barang Kembali <span aria-hidden="true">•</span> Pos Utama Polibatam</p>
            <p class="text-muted">${aktif} Kasus Aktif <span aria-hidden="true">•</span> ${diproses} Klaim Diproses</p>
          </div>
        </div>

        <div class="login-resolved">
          <p class="meta-mono uppercase-track">Baru diselesaikan</p>
          <ul class="border-b">
            ${resolved
              .map(
                (r) => `
                <li class="login-resolved-row">
                  <span class="meta-mono">
                    <span class="text-ink">#${escHtml(r.kode_laporan)}</span><br />
                    ${escHtml(formatRelativeTimeID(r.dibuat, r.tanggal))}
                  </span>
                  <span class="min-w-0">
                    <span class="block truncate text-base font-semibold text-ink">${escHtml(r.nama_barang)}</span>
                    <span class="meta-mono block truncate">${escHtml(r.lokasi)}</span>
                  </span>
                  <span class="badge-status ${r.status === 'Cocok/Ditemukan' ? 'badge-amber' : 'badge-green'}" style="padding:0.375rem 0.625rem;">
                    ${r.status === 'Cocok/Ditemukan' ? 'Serah terima' : 'Kembali'}
                  </span>
                </li>
              `
              )
              .join('')}
          </ul>
        </div>
      </section>

      <section class="login-form-panel">
        <div class="mx-auto flex-col gap-8 w-full" style="max-width:28rem;">
          <div role="radiogroup" aria-label="Pilih jenis akses" class="role-switcher">
            ${ROLES.map((r) => {
              const active = loginDraft.role === r.key;
              return `
                <button
                  type="button"
                  role="radio"
                  aria-checked="${active ? 'true' : 'false'}"
                  ${redirecting && !active ? 'disabled' : ''}
                  data-login-role="${r.key}"
                  class="role-switcher__btn ${active ? 'is-active' : ''}"
                >
                  <span class="text-sm font-semibold leading-5">${r.label}</span>
                  <span class="font-mono-id" style="font-size:11px;line-height:1rem;opacity:0.8;">${r.id}</span>
                </button>
              `;
            }).join('')}
          </div>

          <div class="flex-col gap-2">
            <p class="meta-mono uppercase-track">
              ${isAdmin ? 'Akses terbatas · Pos Keamanan' : loginDraft.mode === 'register' ? 'Akun baru' : 'Portal mahasiswa'}
            </p>
            <h2 class="font-display text-3xl font-bold tracking-hero text-ink">
              ${isAdmin ? 'Masuk ke Command Desk' : loginDraft.mode === 'register' ? 'Daftar dengan NIM' : 'Masuk dengan NIM'}
            </h2>
          </div>

          ${
            loginDraft.errors.form
              ? `<p role="alert" class="alert-border-left">${icons.alertCircle('icon-16')}<span>${escHtml(loginDraft.errors.form)}</span></p>`
              : ''
          }

          ${
            loginDraft.mode === 'login'
              ? `<form id="login-form" novalidate class="flex-col gap-5">
                  <div class="flex-col gap-2">
                    <label for="login-credential" class="text-sm font-semibold text-ink">
                      ${isAdmin ? 'Email / NIP' : 'NIM'}
                    </label>
                    <input
                      id="login-credential"
                      type="text"
                      inputmode="${isAdmin ? 'email' : 'numeric'}"
                      autocomplete="username"
                      value="${escHtml(loginDraft.credential)}"
                      ${redirecting ? 'disabled' : ''}
                      ${loginDraft.errors.credential ? 'aria-invalid="true" aria-describedby="login-credential-error"' : ''}
                      placeholder="${isAdmin ? 'nama@polibatam.ac.id' : '33126057'}"
                      class="field-input field-input--lg ${isAdmin ? '' : 'font-mono-id'}"
                    />
                    ${fieldErr('login-credential', loginDraft.errors.credential)}
                  </div>

                  <div class="flex-col gap-2">
                    <label for="login-password" class="text-sm font-semibold text-ink">Kata sandi</label>
                    <div style="position:relative;">
                      <input
                        id="login-password"
                        type="${loginDraft.showPassword ? 'text' : 'password'}"
                        autocomplete="current-password"
                        value="${escHtml(loginDraft.password)}"
                        ${redirecting ? 'disabled' : ''}
                        ${loginDraft.errors.password ? 'aria-invalid="true" aria-describedby="login-password-error"' : ''}
                        class="field-input field-input--lg"
                        style="padding-right:3rem;"
                      />
                      <button
                        type="button"
                        data-toggle-pw
                        class="pass-eye-btn"
                        aria-label="${loginDraft.showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}"
                        aria-pressed="${loginDraft.showPassword ? 'true' : 'false'}"
                      >
                        ${loginDraft.showPassword ? icons.eyeOff('icon-16') : icons.eye('icon-16')}
                      </button>
                    </div>
                    ${fieldErr('login-password', loginDraft.errors.password)}
                  </div>

                  <button
                    type="submit"
                    ${redirecting ? 'disabled aria-busy="true"' : 'aria-busy="false"'}
                    class="primary-btn mt-2 w-full text-base"
                    style="height:48px;"
                  >
                    ${redirecting ? 'Mengalihkan…' : isAdmin ? 'Masuk ke Command Desk' : 'Masuk'}
                  </button>

                  ${
                    redirecting
                      ? `<p role="status" class="meta-mono flex items-center gap-2 text-ink">
                          <span class="pulse-dot" aria-hidden="true"></span>
                          <span>Redirecting to → ${escHtml(redirectPath)}</span>
                        </p>`
                      : isAdmin
                        ? `<p class="meta-mono flex items-center gap-2">
                            ${icons.lock('icon-14')}
                            <span>Aktivitas akun petugas tercatat di log Pos Keamanan.</span>
                          </p>`
                        : `<p class="text-sm text-muted">
                            Belum punya akun?
                            <button type="button" data-login-mode="register" class="text-link-btn" style="display:inline-flex;">
                              Daftar dengan NIM
                            </button>
                          </p>`
                  }
                </form>`
              : `<form id="register-form" novalidate class="flex-col gap-4">
                  ${[
                    ['nama', 'Nama lengkap', 'text', 'name'],
                    ['nim', 'NIM', 'text', 'username'],
                    ['nohp', 'Nomor HP / WhatsApp', 'tel', 'tel'],
                    ['email', 'Email kampus (opsional)', 'email', 'email'],
                    ['password', 'Kata sandi (min. 6 karakter)', 'password', 'new-password'],
                  ]
                    .map(
                      ([key, label, type, auto]) => `
                      <div class="flex-col gap-2">
                        <label for="reg-${key}" class="text-sm font-semibold text-ink">${label}</label>
                        <input
                          id="reg-${key}"
                          type="${type}"
                          autocomplete="${auto}"
                          ${key === 'nim' ? 'inputmode="numeric"' : ''}
                          value="${escHtml(loginDraft.reg[key])}"
                          data-reg-field="${key}"
                          class="field-input field-input--lg ${key === 'nim' ? 'font-mono-id' : ''}"
                        />
                      </div>
                    `
                    )
                    .join('')}
                  <button type="submit" class="primary-btn mt-2 w-full text-base" style="height:48px;">
                    Daftar &amp; masuk
                  </button>
                  <button type="button" data-login-mode="login" class="text-link-btn w-fit">
                    Sudah punya akun? Masuk
                  </button>
                </form>`
          }

          ${
            loginDraft.mode === 'login' && !redirecting
              ? `<div class="flex items-center justify-between gap-4 border-t pt-5">
                  <p class="meta-mono">
                    Demo · ${DEMO[loginDraft.role].credential} / ${DEMO[loginDraft.role].password}
                  </p>
                  <button type="button" data-demo-fill class="text-link-btn shrink-0">
                    Isi otomatis
                  </button>
                </div>`
              : ''
          }
        </div>
      </section>
    </div>
  `;
}

export function bindLoginPage(container, state, handlers) {
  const root = container.querySelector('[data-login-root]');
  if (!root) return;

  const rerender = () => {
    container.innerHTML = renderLoginPage(state);
    bindLoginPage(container, state, handlers);
  };

  const backBtn = root.querySelector('[data-login-back]');
  if (backBtn) backBtn.addEventListener('click', () => handlers.onBack());

  root.querySelectorAll('[data-login-role]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (state.redirectPath !== null) return;
      loginDraft.role = btn.getAttribute('data-login-role');
      loginDraft.mode = 'login';
      loginDraft.credential = '';
      loginDraft.password = '';
      loginDraft.errors = {};
      rerender();
    });
  });

  root.querySelectorAll('[data-login-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      loginDraft.mode = btn.getAttribute('data-login-mode');
      loginDraft.errors = {};
      rerender();
    });
  });

  const credInput = root.querySelector('#login-credential');
  if (credInput) {
    credInput.addEventListener('input', (e) => {
      loginDraft.credential = e.target.value;
      if (loginDraft.errors.credential || loginDraft.errors.form) {
        loginDraft.errors.credential = undefined;
        loginDraft.errors.form = undefined;
      }
    });
  }

  const pwInput = root.querySelector('#login-password');
  if (pwInput) {
    pwInput.addEventListener('input', (e) => {
      loginDraft.password = e.target.value;
      if (loginDraft.errors.password || loginDraft.errors.form) {
        loginDraft.errors.password = undefined;
        loginDraft.errors.form = undefined;
      }
    });
  }

  const togglePw = root.querySelector('[data-toggle-pw]');
  if (togglePw && pwInput) {
    togglePw.addEventListener('click', () => {
      loginDraft.showPassword = !loginDraft.showPassword;
      pwInput.type = loginDraft.showPassword ? 'text' : 'password';
      togglePw.setAttribute('aria-pressed', loginDraft.showPassword ? 'true' : 'false');
      togglePw.setAttribute(
        'aria-label',
        loginDraft.showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'
      );
      togglePw.innerHTML = loginDraft.showPassword ? icons.eyeOff('icon-16') : icons.eye('icon-16');
    });
  }

  const demoFill = root.querySelector('[data-demo-fill]');
  if (demoFill) {
    demoFill.addEventListener('click', () => {
      loginDraft.credential = DEMO[loginDraft.role].credential;
      loginDraft.password = DEMO[loginDraft.role].password;
      loginDraft.errors = {};
      rerender();
    });
  }

  const loginForm = root.querySelector('#login-form');
  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const isAdmin = loginDraft.role === 'admin';
      const value = loginDraft.credential.trim();
      const next = {};
      if (!value) {
        next.credential = isAdmin ? 'Email atau NIP wajib diisi.' : 'NIM wajib diisi.';
      } else if (isAdmin && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) && !/^\d{18}$/.test(value)) {
        next.credential = 'Gunakan email dinas atau NIP 18 digit.';
      } else if (!isAdmin && !/^\d{8,10}$/.test(value)) {
        next.credential = 'NIM terdiri dari 8–10 digit angka.';
      }
      if (!loginDraft.password) next.password = 'Kata sandi wajib diisi.';

      loginDraft.errors = next;
      if (next.credential || next.password) {
        rerender();
        container.querySelector(next.credential ? '#login-credential' : '#login-password')?.focus();
        return;
      }

      const res = await handlers.onLogin(value, loginDraft.password, loginDraft.role);
      if (!res.ok) {
        loginDraft.errors = { form: res.message };
        rerender();
      } else {
        loginDraft.credential = '';
        loginDraft.password = '';
        loginDraft.errors = {};
      }
    });
  }

  root.querySelectorAll('[data-reg-field]').forEach((inp) => {
    inp.addEventListener('input', (e) => {
      const key = inp.getAttribute('data-reg-field');
      loginDraft.reg[key] = e.target.value;
    });
  });

  const regForm = root.querySelector('#register-form');
  if (regForm) {
    regForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const res = await handlers.onRegister({ ...loginDraft.reg });
      if (!res.ok) {
        loginDraft.errors = { form: res.message };
        rerender();
      } else {
        loginDraft.reg = { nama: '', nim: '', nohp: '', email: '', password: '' };
        loginDraft.errors = {};
      }
    });
  }
}
