// Standalone Editorial Glassmorphism Authentication Entrypoint (frontend/login.html)
// Preserves 100% of JWT auth, registration, validation, and index.html redirect logic.

import { API_BASE_URL, api, clearSessionStorage, escapeHTML, getToken, setStoredUser, setToken } from './api.js';
import { icons } from './icons.js';
import { renderTopProgressBar, updateTopProgressBar } from './ui.js';

const escHtml = escapeHTML;
// Active backend origin resolved automatically (Express :5000 / XAMPP Apache auto-port / Cloud)
void API_BASE_URL;

const REMEMBER_KEY = 'fi_pro13_remember_cred';

const ROLES = [
  { key: 'mahasiswa', label: 'Mahasiswa' },
  { key: 'admin', label: 'Admin / Keamanan' },
];

const DEMO = {
  mahasiswa: { credential: '33126057', password: 'mhs123' },
  admin: { credential: 'security@polibatam.ac.id', password: 'admin123' },
};

function readRemembered() {
  try {
    const raw = localStorage.getItem(REMEMBER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveRemembered(enabled, role, credential) {
  try {
    if (enabled && credential) {
      localStorage.setItem(REMEMBER_KEY, JSON.stringify({ role, credential }));
    } else {
      localStorage.removeItem(REMEMBER_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

const remembered = readRemembered();
const initialParams =
  typeof window !== 'undefined' ? new URLSearchParams(window.location.search || '') : new URLSearchParams();
const initialInfoBanner =
  initialParams.get('reason') === 'session_expired'
    ? 'Sesi Anda telah berakhir. Silakan masuk kembali.'
    : '';
if (initialInfoBanner && typeof window !== 'undefined' && window.history?.replaceState) {
  window.history.replaceState(null, '', window.location.pathname);
}

const draft = {
  role: remembered?.role === 'admin' ? 'admin' : 'mahasiswa',
  mode: 'login',
  credential: remembered?.credential || '',
  password: '',
  rememberMe: Boolean(remembered?.credential),
  showPassword: false,
  showRegPassword: false,
  submitting: false,
  redirectPath: null,
  infoMessage: initialInfoBanner,
  errors: {},
  toastMessage: '',
  reg: { nama: '', nim: '', nohp: '', email: '', password: '' },
};

const rootEl = document.getElementById('login-app');
let toastTimer = null;

function showToast(message) {
  draft.toastMessage = message;
  const existing = rootEl.querySelector('[data-login-toast]');
  if (existing) {
    existing.querySelector('[data-login-toast-text]').textContent = message;
  } else {
    const toastEl = document.createElement('div');
    toastEl.className = 'login-toast';
    toastEl.setAttribute('role', 'status');
    toastEl.setAttribute('data-login-toast', '');
    toastEl.innerHTML = `${icons.checkCircle2('icon-14')}<span data-login-toast-text>${escHtml(message)}</span>`;
    rootEl.appendChild(toastEl);
  }
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    draft.toastMessage = '';
    rootEl.querySelector('[data-login-toast]')?.remove();
  }, 2600);
}

function renderFieldError(id, msg) {
  return msg
    ? `<p id="${id}-error" class="pill-field__error">${icons.alertCircle('icon-12')}<span>${escHtml(msg)}</span></p>`
    : '';
}

function renderLoginModeForm(isAdmin, busy) {
  return `
    <form id="login-form" novalidate class="glass-form">
      <div class="pill-field-group">
        <label for="login-credential" class="sr-only">${isAdmin ? 'NIP atau Email Dinas' : 'NIM Mahasiswa'}</label>
        <div class="pill-field ${draft.errors.credential ? 'is-error' : ''}">
          <span class="pill-field__icon">${icons.user('icon-16')}</span>
          <input
            id="login-credential"
            type="text"
            inputmode="${isAdmin ? 'email' : 'numeric'}"
            autocomplete="username"
            value="${escHtml(draft.credential)}"
            ${busy ? 'disabled' : ''}
            ${draft.errors.credential ? 'aria-invalid="true" aria-describedby="login-credential-error"' : ''}
            placeholder="${isAdmin ? 'NIP / Email Dinas (security@polibatam.ac.id)' : 'NIM Mahasiswa (cth: 33126057)'}"
            class="pill-field__input ${isAdmin ? '' : 'font-mono-id'}"
          />
        </div>
        ${renderFieldError('login-credential', draft.errors.credential)}
      </div>

      <div class="pill-field-group">
        <label for="login-password" class="sr-only">Kata Sandi</label>
        <div class="pill-field ${draft.errors.password ? 'is-error' : ''}">
          <span class="pill-field__icon">${icons.lock('icon-16')}</span>
          <input
            id="login-password"
            type="${draft.showPassword ? 'text' : 'password'}"
            autocomplete="current-password"
            value="${escHtml(draft.password)}"
            ${busy ? 'disabled' : ''}
            ${draft.errors.password ? 'aria-invalid="true" aria-describedby="login-password-error"' : ''}
            placeholder="Kata Sandi"
            class="pill-field__input"
          />
          <button
            type="button"
            data-toggle-pw="login"
            class="pill-field__eye"
            aria-label="${draft.showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}"
            aria-pressed="${draft.showPassword ? 'true' : 'false'}"
          >
            ${draft.showPassword ? icons.eyeOff('icon-16') : icons.eye('icon-16')}
          </button>
        </div>
        ${renderFieldError('login-password', draft.errors.password)}
      </div>

      <label class="glass-remember">
        <input id="login-remember" type="checkbox" ${draft.rememberMe ? 'checked' : ''} ${busy ? 'disabled' : ''} />
        <span>Ingat saya</span>
      </label>

      ${
        draft.errors.form
          ? `<div role="alert" class="glass-alert">${icons.alertCircle('icon-16 shrink-0')}<span>${escHtml(draft.errors.form)}</span></div>`
          : ''
      }

      <button type="submit" ${busy ? 'disabled aria-busy="true"' : 'aria-busy="false"'} class="glass-cta-btn">
        ${draft.redirectPath ? 'Mengalihkan…' : draft.submitting ? 'Memverifikasi…' : 'Masuk'}
      </button>
    </form>
  `;
}

function renderRegisterModeForm(busy) {
  return `
    <form id="register-form" novalidate class="glass-form">
      <div class="pill-field-group">
        <label for="reg-nama" class="sr-only">Nama Lengkap</label>
        <div class="pill-field ${draft.errors.nama ? 'is-error' : ''}">
          <span class="pill-field__icon">${icons.user('icon-16')}</span>
          <input
            id="reg-nama"
            type="text"
            autocomplete="name"
            placeholder="Nama Lengkap"
            value="${escHtml(draft.reg.nama)}"
            ${busy ? 'disabled' : ''}
            data-reg-field="nama"
            class="pill-field__input"
          />
        </div>
        ${renderFieldError('reg-nama', draft.errors.nama)}
      </div>

      <div class="pill-field-group">
        <label for="reg-nim" class="sr-only">NIM (8–10 digit)</label>
        <div class="pill-field ${draft.errors.nim ? 'is-error' : ''}">
          <span class="pill-field__icon">${icons.idCard('icon-16')}</span>
          <input
            id="reg-nim"
            type="text"
            inputmode="numeric"
            autocomplete="username"
            placeholder="NIM (8–10 digit)"
            value="${escHtml(draft.reg.nim)}"
            ${busy ? 'disabled' : ''}
            data-reg-field="nim"
            class="pill-field__input font-mono-id"
          />
        </div>
        ${renderFieldError('reg-nim', draft.errors.nim)}
      </div>

      <div class="pill-field-group">
        <label for="reg-nohp" class="sr-only">Nomor HP (08xx)</label>
        <div class="pill-field ${draft.errors.nohp ? 'is-error' : ''}">
          <span class="pill-field__icon">${icons.phone('icon-16')}</span>
          <input
            id="reg-nohp"
            type="tel"
            autocomplete="tel"
            placeholder="Nomor HP (08xx)"
            value="${escHtml(draft.reg.nohp)}"
            ${busy ? 'disabled' : ''}
            data-reg-field="nohp"
            class="pill-field__input font-mono-id"
          />
        </div>
        ${renderFieldError('reg-nohp', draft.errors.nohp)}
      </div>

      <div class="pill-field-group">
        <label for="reg-email" class="sr-only">Email Polibatam</label>
        <div class="pill-field ${draft.errors.email ? 'is-error' : ''}">
          <span class="pill-field__icon">${icons.mail('icon-16')}</span>
          <input
            id="reg-email"
            type="email"
            autocomplete="email"
            placeholder="Email Polibatam"
            value="${escHtml(draft.reg.email)}"
            ${busy ? 'disabled' : ''}
            data-reg-field="email"
            class="pill-field__input"
          />
        </div>
        ${renderFieldError('reg-email', draft.errors.email)}
      </div>

      <div class="pill-field-group">
        <label for="reg-password" class="sr-only">Kata Sandi (min. 6 karakter)</label>
        <div class="pill-field ${draft.errors.regPassword ? 'is-error' : ''}">
          <span class="pill-field__icon">${icons.lock('icon-16')}</span>
          <input
            id="reg-password"
            type="${draft.showRegPassword ? 'text' : 'password'}"
            autocomplete="new-password"
            placeholder="Kata Sandi (min. 6 karakter)"
            value="${escHtml(draft.reg.password)}"
            ${busy ? 'disabled' : ''}
            data-reg-field="password"
            class="pill-field__input"
          />
          <button
            type="button"
            data-toggle-pw="register"
            class="pill-field__eye"
            aria-label="${draft.showRegPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}"
            aria-pressed="${draft.showRegPassword ? 'true' : 'false'}"
          >
            ${draft.showRegPassword ? icons.eyeOff('icon-16') : icons.eye('icon-16')}
          </button>
        </div>
        ${renderFieldError('reg-password', draft.errors.regPassword)}
      </div>

      ${
        draft.errors.form
          ? `<div role="alert" class="glass-alert">${icons.alertCircle('icon-16 shrink-0')}<span>${escHtml(draft.errors.form)}</span></div>`
          : ''
      }

      <button type="submit" ${busy ? 'disabled aria-busy="true"' : 'aria-busy="false"'} class="glass-cta-btn">
        ${draft.redirectPath ? 'Mengalihkan…' : draft.submitting ? 'Mendaftarkan…' : 'Daftar Sekarang'}
      </button>
    </form>
  `;
}

function renderLoginView() {
  const isAdmin = draft.role === 'admin';
  const isRegister = !isAdmin && draft.mode === 'register';
  const redirecting = draft.redirectPath !== null;
  const busy = draft.submitting || redirecting;

  const switchLineHtml = isAdmin
    ? `<p class="glass-auth-card__switch">Akses resmi Petugas Pos Keamanan</p>`
    : isRegister
      ? `<p class="glass-auth-card__switch">Sudah punya akun? <button type="button" data-login-mode="login" class="glass-auth-card__switch-btn">Masuk</button></p>`
      : `<p class="glass-auth-card__switch">Belum punya akun? <button type="button" data-login-mode="register" class="glass-auth-card__switch-btn">Daftar</button></p>`;

  return `
    <div id="login-progress-slot">${renderTopProgressBar(busy, true)}</div>
    <main class="login-stage" data-login-root>
      <h1 class="login-stage__heading">Masuk / Registrasi</h1>

      <section class="campus-showcase" aria-label="Portal Autentikasi FindIt Polibatam">
        <div class="campus-brand">
          <div class="campus-brand__wordmark" aria-label="FindIt">
            <span>FindIt</span>
            <span class="campus-brand__lens" aria-hidden="true">${icons.search('icon-14')}</span>
          </div>
          <p class="campus-brand__sub">/ Kampus Lost &amp; Found</p>
        </div>

        <div class="glass-auth-card">
          <h2 class="glass-auth-card__title">
            ${isRegister ? 'Daftar Akun Baru' : 'Masuk ke FindIt'}
          </h2>
          ${switchLineHtml}

          <div role="radiogroup" aria-label="Pilih peran pengguna" class="glass-role-pill">
            ${ROLES.map((r) => {
              const active = draft.role === r.key;
              return `
                <button
                  type="button"
                  role="radio"
                  aria-checked="${active ? 'true' : 'false'}"
                  ${busy && !active ? 'disabled' : ''}
                  data-login-role="${r.key}"
                  class="glass-role-pill__btn ${active ? 'is-active' : ''}"
                >
                  ${r.label}
                </button>
              `;
            }).join('')}
          </div>

          ${
            draft.infoMessage
              ? `<div role="status" class="glass-info-banner">${icons.info('icon-16 shrink-0')}<span>${escHtml(draft.infoMessage)}</span></div>`
              : ''
          }

          ${isRegister ? renderRegisterModeForm(busy) : renderLoginModeForm(isAdmin, busy)}

          ${
            redirecting
              ? `<p role="status" class="glass-redirect-status">
                  <span class="pulse-dot" aria-hidden="true"></span>
                  <span>Redirecting to → ${escHtml(draft.redirectPath)}</span>
                </p>`
              : ''
          }

          <div class="glass-divider" aria-hidden="true">
            <span>Atau masuk dengan</span>
          </div>

          <button
            type="button"
            data-campus-demo-fill
            ${busy ? 'disabled' : ''}
            class="campus-pill-badge"
            title="Klik untuk mengisi kredensial demo ${isAdmin ? 'Admin / Keamanan' : 'Mahasiswa'}"
          >
            ${icons.shieldCheck('icon-16')}
            <span>Politeknik Negeri Batam</span>
          </button>
        </div>
      </section>
    </main>
    ${
      draft.toastMessage
        ? `<div class="login-toast" role="status" data-login-toast>${icons.checkCircle2('icon-14')}<span data-login-toast-text>${escHtml(draft.toastMessage)}</span></div>`
        : ''
    }
  `;
}

function redirectAfterAuth(user) {
  const isAdmin = user?.role === 'admin';
  draft.submitting = false;
  draft.redirectPath = isAdmin ? '/admin/command-desk' : '/mahasiswa/feed';
  renderAndBind();
  const bar = rootEl.querySelector('[data-top-progress="main"]');
  updateTopProgressBar(bar, true);

  window.setTimeout(() => {
    window.location.replace(isAdmin ? 'index.html#/admin' : 'index.html#/feed');
  }, 600);
}

function bindEvents() {
  const root = rootEl.querySelector('[data-login-root]');
  if (!root) return;

  root.querySelectorAll('[data-login-role]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (draft.submitting || draft.redirectPath !== null) return;
      const nextRole = btn.getAttribute('data-login-role');
      if (draft.role === nextRole) return;
      draft.role = nextRole;
      draft.mode = 'login';
      draft.credential = '';
      draft.password = '';
      draft.errors = {};
      renderAndBind();
    });
  });

  root.querySelectorAll('[data-login-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (draft.submitting || draft.redirectPath !== null) return;
      draft.mode = btn.getAttribute('data-login-mode');
      draft.errors = {};
      renderAndBind();
    });
  });

  const credInput = root.querySelector('#login-credential');
  if (credInput) {
    credInput.addEventListener('input', (e) => {
      draft.credential = e.target.value;
      if (draft.errors.credential || draft.errors.form) {
        draft.errors.credential = undefined;
        draft.errors.form = undefined;
      }
    });
  }

  const pwInput = root.querySelector('#login-password');
  if (pwInput) {
    pwInput.addEventListener('input', (e) => {
      draft.password = e.target.value;
      if (draft.errors.password || draft.errors.form) {
        draft.errors.password = undefined;
        draft.errors.form = undefined;
      }
    });
  }

  const rememberCb = root.querySelector('#login-remember');
  if (rememberCb) {
    rememberCb.addEventListener('change', (e) => {
      draft.rememberMe = e.target.checked;
      if (!draft.rememberMe) saveRemembered(false, draft.role, '');
    });
  }

  root.querySelectorAll('[data-toggle-pw]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.getAttribute('data-toggle-pw');
      if (target === 'register') {
        draft.showRegPassword = !draft.showRegPassword;
        const inp = root.querySelector('#reg-password');
        if (inp) inp.type = draft.showRegPassword ? 'text' : 'password';
        btn.setAttribute('aria-pressed', draft.showRegPassword ? 'true' : 'false');
        btn.innerHTML = draft.showRegPassword ? icons.eyeOff('icon-16') : icons.eye('icon-16');
      } else {
        draft.showPassword = !draft.showPassword;
        if (pwInput) pwInput.type = draft.showPassword ? 'text' : 'password';
        btn.setAttribute('aria-pressed', draft.showPassword ? 'true' : 'false');
        btn.innerHTML = draft.showPassword ? icons.eyeOff('icon-16') : icons.eye('icon-16');
      }
    });
  });

  const demoBadgeBtn = root.querySelector('[data-campus-demo-fill]');
  if (demoBadgeBtn) {
    demoBadgeBtn.addEventListener('click', () => {
      if (draft.submitting || draft.redirectPath !== null) return;
      draft.mode = 'login';
      draft.credential = DEMO[draft.role].credential;
      draft.password = DEMO[draft.role].password;
      draft.errors = {};
      renderAndBind();
      showToast(draft.role === 'admin' ? 'Akun demo Admin terisi' : 'Akun demo Yusuf Fauzi (33126057) terisi');
    });
  }

  const loginForm = root.querySelector('#login-form');
  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const isAdmin = draft.role === 'admin';
      const value = draft.credential.trim();
      const next = {};

      if (!value) {
        next.credential = isAdmin ? 'NIP atau Email Dinas wajib diisi.' : 'NIM Mahasiswa wajib diisi.';
      } else if (isAdmin && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) && !/^\d{18}$/.test(value)) {
        next.credential = 'Gunakan email dinas atau NIP 18 digit.';
      } else if (!isAdmin && !/^[A-Za-z0-9.-]{5,20}$/.test(value)) {
        next.credential = 'Format NIM tidak valid (8–10 digit).';
      }
      if (!draft.password) {
        next.password = 'Kata sandi wajib diisi.';
      }

      draft.errors = next;
      if (next.credential || next.password) {
        renderAndBind();
        rootEl.querySelector(next.credential ? '#login-credential' : '#login-password')?.focus();
        return;
      }

      draft.submitting = true;
      draft.errors = {};
      renderAndBind();

      const res = await api.auth.login({
        credential: value,
        password: draft.password,
        role: draft.role,
      });

      if (!res.ok || !res.data?.token) {
        draft.submitting = false;
        draft.errors = { form: res.message || 'NIM/Email atau kata sandi tidak sesuai.' };
        renderAndBind();
        return;
      }

      saveRemembered(draft.rememberMe, draft.role, value);
      setToken(res.data.token);
      setStoredUser(res.data.user);
      redirectAfterAuth(res.data.user);
    });
  }

  root.querySelectorAll('[data-reg-field]').forEach((inp) => {
    inp.addEventListener('input', (e) => {
      const key = inp.getAttribute('data-reg-field');
      draft.reg[key] = e.target.value;
      if (draft.errors[key] || draft.errors.regPassword || draft.errors.form) {
        draft.errors[key] = undefined;
        if (key === 'password') draft.errors.regPassword = undefined;
        draft.errors.form = undefined;
      }
    });
  });

  const regForm = root.querySelector('#register-form');
  if (regForm) {
    regForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const nama = draft.reg.nama.trim();
      const nim = draft.reg.nim.trim();
      const nohp = draft.reg.nohp.trim();
      const email = draft.reg.email.trim();
      const password = draft.reg.password;
      const next = {};

      if (nama.length < 2) next.nama = 'Nama lengkap wajib diisi.';
      if (!/^\d{8,10}$/.test(nim)) next.nim = 'NIM harus terdiri dari 8–10 digit angka.';
      if (!/^(\+62|62|0)8[0-9]{8,12}$/.test(nohp.replace(/[\s-]/g, ''))) {
        next.nohp = 'Gunakan format nomor HP Indonesia (08xx / +62xx).';
      }
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        next.email = 'Format email Polibatam tidak valid.';
      }
      if (password.length < 6) next.regPassword = 'Kata sandi minimal 6 karakter.';

      draft.errors = next;
      if (Object.keys(next).length > 0) {
        renderAndBind();
        return;
      }

      draft.submitting = true;
      draft.errors = {};
      renderAndBind();

      const res = await api.auth.register({ nama, nim, nohp, email, password });
      if (!res.ok || !res.data?.token) {
        draft.submitting = false;
        draft.errors = { form: res.message || 'Registrasi gagal. Periksa kembali data Anda.' };
        renderAndBind();
        return;
      }

      setToken(res.data.token);
      setStoredUser(res.data.user);
      redirectAfterAuth(res.data.user);
    });
  }
}

function renderAndBind() {
  rootEl.innerHTML = renderLoginView();
  bindEvents();
}

async function initLoginPage() {
  const existingToken = getToken();
  if (existingToken) {
    const meRes = await api.auth.me({ silentUnauthorized: true });
    if (meRes.ok && meRes.data?.user) {
      setStoredUser(meRes.data.user);
      window.location.replace(meRes.data.user.role === 'admin' ? 'index.html#/admin' : 'index.html#/feed');
      return;
    }
    clearSessionStorage();
  }
  renderAndBind();
}

initLoginPage();
