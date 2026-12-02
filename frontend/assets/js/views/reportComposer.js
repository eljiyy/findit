// Split-screen ReportComposer view with live preview card & DropZone upload

import { icons } from '../icons.js';
import { escHtml } from '../printDocs.js';
import { IMG_FALLBACK_ATTR, resolveMediaUrl } from '../api.js';
import { formatTanggalID, isValidKontak, todayISO } from '../state.js';
import { bindDropZone, renderCaseStatusBadge, renderDropZone, renderTipeBadge, renderVerifBadge } from '../ui.js';

const BUILDING_LABEL = {
  'Gedung Utama': 'Gedung Utama',
  Techno: 'Gedung Techno',
  TA: 'Gedung TA',
  RTF: 'Gedung RTF',
  'Area Lainnya': 'Area Kampus',
};

const CAMPUS_LOCATIONS = [
  { gedung: 'Gedung Utama', spots: ['Lobby Utama', 'Kantin Lt. 1', 'Auditorium', 'Parkiran Timur'] },
  { gedung: 'Techno', spots: ['Workshop Lt. 1', 'Lab Robotika Lt. 2', 'Co-Working Lt. 5'] },
  { gedung: 'TA', spots: ['Ruang Baca Lt. 1', 'Perpustakaan Lt. 2', 'Ruang Kelas 304'] },
  { gedung: 'RTF', spots: ['Studio Multimedia', 'Lab Rendering Lt. 3'] },
  { gedung: 'Area Lainnya', spots: ['Masjid Kampus', 'Halte Bus', 'Lapangan Olahraga'] },
];

const encodeLoc = (gedung, lokasi) => `${gedung}|${lokasi}`;
const decodeLoc = (value) => {
  const [gedung, ...rest] = String(value || '').split('|');
  return { gedung, lokasi: rest.join('|') };
};

const composerDraft = {
  key: null,
  tipe: 'Hilang',
  nama: '',
  locValue: '',
  ciri: '',
  idKategori: 0,
  tanggal: todayISO(),
  kontak: '',
  idPelapor: 0,
  foto: null,
  rawFile: null,
  fotoRemoved: false,
  errors: {},
};

export function initComposerDraft(state) {
  const editing = state.editingReport;
  const draftKey = editing ? `edit-${editing.id_laporan}` : `new-${state.composerTipe}-${state.session?.nim || 'guest'}`;
  if (composerDraft.key === draftKey) {
    if (
      state.kategori?.length > 0 &&
      !state.kategori.some((c) => Number(c.id_kategori) === Number(composerDraft.idKategori))
    ) {
      composerDraft.idKategori = state.kategori[0].id_kategori;
    }
    return;
  }

  const ownPelapor = state.session ? state.pelapor.find((p) => p.nim === state.session.nim) : null;
  composerDraft.key = draftKey;
  composerDraft.tipe = editing?.tipe ?? state.composerTipe ?? 'Hilang';
  composerDraft.nama = editing?.nama_barang ?? '';
  composerDraft.locValue = editing ? encodeLoc(editing.gedung, editing.lokasi) : '';
  composerDraft.ciri = editing?.ciri ?? '';
  composerDraft.idKategori = editing?.id_kategori ?? state.kategori[0]?.id_kategori ?? 1;
  composerDraft.tanggal = editing?.tanggal ? String(editing.tanggal).slice(0, 10) : todayISO();
  composerDraft.kontak =
    editing && !editing.kontak_termasking
      ? editing.kontak
      : state.session?.nohp || state.session?.email || '';
  composerDraft.idPelapor = editing?.id_pelapor ?? ownPelapor?.id_pelapor ?? state.pelapor[0]?.id_pelapor ?? 1;
  composerDraft.foto = editing?.foto
    ? { name: 'Foto tersimpan', size: 0, type: 'image/*', previewUrl: editing.foto }
    : null;
  composerDraft.rawFile = null;
  composerDraft.fotoRemoved = false;
  composerDraft.errors = {};
}

export function resetComposerDraft() {
  composerDraft.key = null;
}

function renderPreviewCard(state) {
  const editing = state.editingReport;
  const loc = composerDraft.locValue ? decodeLoc(composerDraft.locValue) : null;
  const katObj = state.kategori.find((c) => Number(c.id_kategori) === Number(composerDraft.idKategori));
  const kategoriNama = katObj?.nama_kategori || '-';

  return `
    <article class="app-card flex-col gap-3 p-4">
      <div class="flex items-center justify-center overflow-hidden rounded-lg bg-hairline" style="aspect-ratio:16/10;max-height:180px;">
        ${
          composerDraft.foto?.previewUrl
            ? `<img src="${escHtml(resolveMediaUrl(composerDraft.foto.previewUrl))}" alt="" ${IMG_FALLBACK_ATTR} style="width:100%;height:100%;object-fit:cover;" />`
            : `<span class="meta-mono">Belum ada foto</span>`
        }
      </div>
      <div class="flex flex-wrap gap-2">
        ${renderTipeBadge(composerDraft.tipe)}
        ${renderCaseStatusBadge(editing?.status || 'Aktif')}
        ${renderVerifBadge('Menunggu')}
      </div>
      <p class="meta-mono">
        <span class="text-ink">#${editing ? escHtml(editing.kode_laporan) : 'FND-BARU'}</span> · Baru saja
      </p>
      <h3 class="font-display text-2xl font-bold text-ink tracking-editorial" style="line-height:1.25;">
        ${escHtml(composerDraft.nama.trim() || 'Nama barang')}
      </h3>
      <p class="text-15 leading-6 text-ink">
        ${escHtml(composerDraft.ciri.trim() || 'Deskripsi dan ciri barang akan tampil di sini.')}
      </p>
      <div class="flex-col gap-1 border-t pt-4">
        <p class="meta-mono flex items-start gap-1-5">
          ${icons.mapPin('icon-14')}
          <span>${escHtml(loc?.lokasi || 'Pilih lokasi kampus')}</span>
        </p>
        <p class="meta-mono">
          ${escHtml(kategoriNama)} · ${escHtml(formatTanggalID(composerDraft.tanggal))}
        </p>
      </div>
    </article>
  `;
}

function renderFieldShell({ id, label, required = false, hint = '', error = '', labelRight = '', controlHtml }) {
  return `
    <div class="flex-col gap-2">
      <div class="field-label-row">
        <label for="${id}" class="text-sm font-semibold text-ink">
          ${escHtml(label)}
          ${required ? `<span class="font-mono-id text-ink" style="margin-left:0.25rem;" aria-hidden="true">*</span><span class="sr-only"> (wajib)</span>` : ''}
        </label>
        ${labelRight}
      </div>
      ${controlHtml}
      <div data-field-msg="${id}">
        ${
          error
            ? `<p id="${id}-error" class="field-error">${icons.alertCircle('icon-16')}<span>${escHtml(error)}</span></p>`
            : hint
              ? `<p id="${id}-hint" class="meta-mono">${escHtml(hint)}</p>`
              : ''
        }
      </div>
    </div>
  `;
}

export function renderReportComposer(state) {
  initComposerDraft(state);

  const editing = state.editingReport;
  const categories = state.kategori || [];
  const pelaporList = state.pelapor || [];
  const session = state.session;
  const heading = editing
    ? 'Perbarui laporan'
    : composerDraft.tipe === 'Hilang'
      ? 'Laporkan barang hilang'
      : 'Laporkan barang temuan';

  const presetValues = new Set(
    CAMPUS_LOCATIONS.flatMap((g) =>
      g.spots.map((s) => encodeLoc(g.gedung, `${BUILDING_LABEL[g.gedung]} · ${s}`))
    )
  );
  const loc = composerDraft.locValue ? decodeLoc(composerDraft.locValue) : null;
  const savedLocIsCustom = Boolean(editing && composerDraft.locValue && !presetValues.has(composerDraft.locValue));

  return `
    <div class="page-container composer-wrap" data-composer-root>
      <div class="mb-6 flex-col gap-3 border-b pb-6">
        <button type="button" data-composer-cancel class="text-link-plain w-fit">
          ${icons.arrowLeft('icon-16')}
          <span>Kembali</span>
        </button>
        <p class="meta-mono uppercase-track">
          ${editing ? `Edit · #${escHtml(editing.kode_laporan)}` : 'Laporan baru'}
        </p>
        <h1 class="font-display text-3xl font-extrabold leading-none tracking-hero text-ink" data-composer-heading>
          ${heading}
        </h1>
      </div>

      <div class="composer-grid">
        <aside aria-label="Pratinjau kartu laporan" class="report-preview flex-col gap-4">
          <p class="meta-mono uppercase-track">Pratinjau langsung</p>
          <div data-composer-preview>
            ${renderPreviewCard(state)}
          </div>
          <p class="meta-mono">Kontak Anda disamarkan pada tampilan publik.</p>
        </aside>

        <section class="report-form">
          <form id="report-composer-form" novalidate class="flex-col gap-6">
                  <fieldset>
                    <legend class="mb-3 text-sm font-semibold text-ink">Jenis laporan</legend>
                    <div class="tipe-toggle-group">
                      ${['Hilang', 'Ditemukan']
                        .map(
                          (opt) => `
                          <button
                            type="button"
                            aria-pressed="${composerDraft.tipe === opt ? 'true' : 'false'}"
                            data-composer-tipe="${opt}"
                            class="tipe-toggle-btn ${composerDraft.tipe === opt ? 'is-active' : ''}"
                          >
                            ${opt === 'Hilang' ? 'Saya kehilangan' : 'Saya menemukan'}
                          </button>
                        `
                        )
                        .join('')}
                    </div>
                  </fieldset>

                  ${renderFieldShell({
                    id: 'rf-nama',
                    label: 'Nama barang',
                    required: true,
                    hint: 'Contoh: Tumbler stainless navy 600 ml',
                    error: composerDraft.errors.nama,
                    controlHtml: `<input id="rf-nama" type="text" value="${escHtml(composerDraft.nama)}" ${composerDraft.errors.nama ? 'aria-invalid="true"' : ''} aria-describedby="${composerDraft.errors.nama ? 'rf-nama-error' : 'rf-nama-hint'}" class="field-input" />`,
                  })}

                  ${renderFieldShell({
                    id: 'rf-lokasi',
                    label: 'Lokasi kampus',
                    required: true,
                    hint: 'Pilih titik terdekat dari tempat kejadian.',
                    error: composerDraft.errors.lokasi,
                    controlHtml: `
                      <select id="rf-lokasi" ${composerDraft.errors.lokasi ? 'aria-invalid="true"' : ''} aria-describedby="${composerDraft.errors.lokasi ? 'rf-lokasi-error' : 'rf-lokasi-hint'}" class="field-input">
                        <option value="">Pilih lokasi…</option>
                        ${savedLocIsCustom && loc ? `<option value="${escHtml(composerDraft.locValue)}" selected>${escHtml(loc.lokasi)} (tersimpan)</option>` : ''}
                        ${CAMPUS_LOCATIONS.map(
                          (g) => `
                          <optgroup label="${BUILDING_LABEL[g.gedung]}">
                            ${g.spots
                              .map((s) => {
                                const lokasi = `${BUILDING_LABEL[g.gedung]} · ${s}`;
                                const val = encodeLoc(g.gedung, lokasi);
                                return `<option value="${escHtml(val)}" ${composerDraft.locValue === val ? 'selected' : ''}>${escHtml(s)}</option>`;
                              })
                              .join('')}
                          </optgroup>
                        `
                        ).join('')}
                      </select>
                    `,
                  })}

                  ${renderFieldShell({
                    id: 'rf-ciri',
                    label: 'Deskripsi & ciri barang',
                    required: true,
                    labelRight: `<span class="font-mono-id char-counter ${composerDraft.ciri.length >= 420 ? 'is-near-limit' : ''}" data-ciri-counter aria-live="polite">${composerDraft.ciri.length} / 500</span>`,
                    hint: 'Hindari mencantumkan PIN, kata sandi, atau kode rahasia.',
                    error: composerDraft.errors.ciri,
                    controlHtml: `<textarea id="rf-ciri" rows="4" maxlength="500" ${composerDraft.errors.ciri ? 'aria-invalid="true"' : ''} aria-describedby="${composerDraft.errors.ciri ? 'rf-ciri-error' : 'rf-ciri-hint'}" class="field-textarea">${escHtml(composerDraft.ciri)}</textarea>`,
                  })}

                  <div class="flex-col gap-6 border-t pt-8">
                    <p class="meta-mono uppercase-track">Detail tambahan</p>
                    <div class="grid-2-sm" style="gap:1.5rem;">
                      ${renderFieldShell({
                        id: 'rf-kategori',
                        label: 'Kategori',
                        required: true,
                        error: composerDraft.errors.kategori,
                        controlHtml: `
                          <select id="rf-kategori" ${composerDraft.errors.kategori ? 'aria-invalid="true"' : ''} class="field-input">
                            ${categories
                              .map(
                                (c) => `<option value="${c.id_kategori}" ${Number(composerDraft.idKategori) === Number(c.id_kategori) ? 'selected' : ''}>${escHtml(c.nama_kategori)}</option>`
                              )
                              .join('')}
                          </select>
                        `,
                      })}

                      ${renderFieldShell({
                        id: 'rf-tanggal',
                        label: 'Tanggal kejadian',
                        required: true,
                        error: composerDraft.errors.tanggal,
                        controlHtml: `<input id="rf-tanggal" type="date" max="${todayISO()}" value="${escHtml(composerDraft.tanggal)}" ${composerDraft.errors.tanggal ? 'aria-invalid="true"' : ''} class="font-mono-id field-input" />`,
                      })}
                    </div>

                    ${renderFieldShell({
                      id: 'rf-kontak',
                      label: 'Kontak',
                      required: true,
                      hint: 'Nomor HP atau email kampus. Hanya terlihat oleh petugas.',
                      error: composerDraft.errors.kontak,
                      controlHtml: `<input id="rf-kontak" type="text" inputmode="email" value="${escHtml(composerDraft.kontak)}" ${composerDraft.errors.kontak ? 'aria-invalid="true"' : ''} aria-describedby="${composerDraft.errors.kontak ? 'rf-kontak-error' : 'rf-kontak-hint'}" class="field-input" />`,
                    })}

                    ${
                      session?.role === 'admin'
                        ? renderFieldShell({
                            id: 'rf-pelapor',
                            label: 'Pelapor',
                            controlHtml: `
                              <select id="rf-pelapor" class="field-input">
                                ${pelaporList
                                  .map(
                                    (p) => `<option value="${p.id_pelapor}" ${Number(composerDraft.idPelapor) === Number(p.id_pelapor) ? 'selected' : ''}>${escHtml(p.nama)} (${escHtml(p.nim)})</option>`
                                  )
                                  .join('')}
                              </select>
                            `,
                          })
                        : ''
                    }

                    <div data-composer-dz-wrap>
                      ${renderDropZone({
                        id: 'rf-foto',
                        label: 'Foto barang (opsional)',
                        hint: 'JPG, PNG, WEBP · maks. 3 MB',
                        accept: 'image/jpeg,image/png,image/webp',
                        value: composerDraft.foto,
                        error: composerDraft.errors.foto,
                      })}
                    </div>
                  </div>

                  <div class="flex flex-col gap-3 border-t pt-6 sm-row sm-justify-end">
                    <button type="button" data-composer-cancel class="secondary-btn px-5 text-sm font-medium">Batal</button>
                    <button type="submit" class="primary-btn px-6 text-sm" data-composer-submit>
                      ${editing ? 'Simpan perubahan' : 'Kirim laporan'}
                    </button>
                  </div>
                </form>
        </section>
      </div>
    </div>
  `;
}

export function bindReportComposer(container, state, handlers) {
  const root = container.querySelector('[data-composer-root]');
  if (!root) return;

  root.querySelectorAll('[data-composer-cancel]').forEach((btn) => {
    btn.addEventListener('click', () => {
      resetComposerDraft();
      handlers.onCancel();
    });
  });

  const loginBtn = root.querySelector('[data-composer-login]');
  if (loginBtn) loginBtn.addEventListener('click', () => handlers.onRequireLogin());

  const previewWrap = root.querySelector('[data-composer-preview]');
  const headingEl = root.querySelector('[data-composer-heading]');
  const updatePreview = () => {
    if (previewWrap) previewWrap.innerHTML = renderPreviewCard(state);
    if (headingEl && !state.editingReport) {
      headingEl.textContent =
        composerDraft.tipe === 'Hilang' ? 'Laporkan barang hilang' : 'Laporkan barang temuan';
    }
  };

  const setFieldError = (key, msg, hint = '') => {
    composerDraft.errors[key] = msg || undefined;
    const id = `rf-${key}`;
    const el = root.querySelector(`#${id}`);
    const slot = root.querySelector(`[data-field-msg="${id}"]`);
    if (el) {
      if (msg) el.setAttribute('aria-invalid', 'true');
      else el.removeAttribute('aria-invalid');
    }
    if (slot) {
      slot.innerHTML = msg
        ? `<p id="${id}-error" class="field-error">${icons.alertCircle('icon-16')}<span>${escHtml(msg)}</span></p>`
        : hint
          ? `<p id="${id}-hint" class="meta-mono">${escHtml(hint)}</p>`
          : '';
    }
  };

  root.querySelectorAll('[data-composer-tipe]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.getAttribute('data-composer-tipe');
      composerDraft.tipe = next;
      handlers.onTipeChange(next);
      root.querySelectorAll('[data-composer-tipe]').forEach((b) => {
        const active = b.getAttribute('data-composer-tipe') === next;
        b.setAttribute('aria-pressed', active ? 'true' : 'false');
        b.classList.toggle('is-active', active);
      });
      updatePreview();
    });
  });

  const namaInput = root.querySelector('#rf-nama');
  if (namaInput) {
    namaInput.addEventListener('input', (e) => {
      composerDraft.nama = e.target.value;
      if (composerDraft.errors.nama) setFieldError('nama', '', 'Contoh: Tumbler stainless navy 600 ml');
      updatePreview();
    });
  }

  const lokSelect = root.querySelector('#rf-lokasi');
  if (lokSelect) {
    lokSelect.addEventListener('change', (e) => {
      composerDraft.locValue = e.target.value;
      if (composerDraft.errors.lokasi) setFieldError('lokasi', '', 'Pilih titik terdekat dari tempat kejadian.');
      updatePreview();
    });
  }

  const ciriInput = root.querySelector('#rf-ciri');
  const ciriCounter = root.querySelector('[data-ciri-counter]');
  if (ciriInput) {
    ciriInput.addEventListener('input', (e) => {
      composerDraft.ciri = e.target.value;
      if (ciriCounter) {
        ciriCounter.textContent = `${composerDraft.ciri.length} / 500`;
        ciriCounter.classList.toggle('is-near-limit', composerDraft.ciri.length >= 420);
      }
      if (composerDraft.errors.ciri) {
        setFieldError('ciri', '', 'Hindari mencantumkan PIN, kata sandi, atau kode rahasia.');
      }
      updatePreview();
    });
  }

  const katSelect = root.querySelector('#rf-kategori');
  if (katSelect) {
    katSelect.addEventListener('change', (e) => {
      composerDraft.idKategori = Number(e.target.value);
      if (composerDraft.errors.kategori) setFieldError('kategori', '');
      updatePreview();
    });
  }

  const tglInput = root.querySelector('#rf-tanggal');
  if (tglInput) {
    tglInput.addEventListener('change', (e) => {
      composerDraft.tanggal = e.target.value;
      if (composerDraft.errors.tanggal) setFieldError('tanggal', '');
      updatePreview();
    });
  }

  const kontakInput = root.querySelector('#rf-kontak');
  if (kontakInput) {
    kontakInput.addEventListener('input', (e) => {
      composerDraft.kontak = e.target.value;
      if (composerDraft.errors.kontak) {
        setFieldError('kontak', '', 'Nomor HP atau email kampus. Hanya terlihat oleh petugas.');
      }
    });
  }

  const pelSelect = root.querySelector('#rf-pelapor');
  if (pelSelect) {
    pelSelect.addEventListener('change', (e) => {
      composerDraft.idPelapor = Number(e.target.value);
    });
  }

  const dzWrap = root.querySelector('[data-composer-dz-wrap]');
  const refreshFotoDz = () => {
    if (!dzWrap) return;
    dzWrap.innerHTML = renderDropZone({
      id: 'rf-foto',
      label: 'Foto barang (opsional)',
      hint: 'JPG, PNG, WEBP · maks. 3 MB',
      accept: 'image/jpeg,image/png,image/webp',
      value: composerDraft.foto,
      error: composerDraft.errors.foto,
    });
    bindFotoDz();
    updatePreview();
  };

  const bindFotoDz = () => {
    if (!dzWrap) return;
    bindDropZone(dzWrap, 'rf-foto', {
      onSelect: (f) => {
        const validExt = /\.(jpe?g|png|webp)$/i.test(f.name);
        const validMime = ['image/jpeg', 'image/png', 'image/webp'].includes(f.type);
        if (!validMime && !validExt) {
          composerDraft.errors.foto = 'Gunakan file gambar JPG, PNG, atau WEBP.';
          refreshFotoDz();
          return;
        }
        if (f.size > 3 * 1024 * 1024) {
          composerDraft.errors.foto = 'Ukuran foto melebihi 3 MB.';
          refreshFotoDz();
          return;
        }
        composerDraft.errors.foto = undefined;
        composerDraft.rawFile = f;
        composerDraft.fotoRemoved = false;
        const reader = new FileReader();
        reader.onload = () => {
          composerDraft.foto = {
            name: f.name,
            size: f.size,
            type: f.type,
            previewUrl: String(reader.result),
          };
          refreshFotoDz();
        };
        reader.readAsDataURL(f);
      },
      onClear: () => {
        composerDraft.foto = null;
        composerDraft.rawFile = null;
        composerDraft.fotoRemoved = true;
        composerDraft.errors.foto = undefined;
        refreshFotoDz();
      },
    });
  };
  bindFotoDz();

  const form = root.querySelector('#report-composer-form');
  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const loc = composerDraft.locValue ? decodeLoc(composerDraft.locValue) : null;
      const next = {};
      if (composerDraft.nama.trim().length < 2) next.nama = 'Nama barang wajib diisi, minimal 2 karakter.';
      if (!loc || !loc.gedung || !loc.lokasi) next.lokasi = 'Pilih lokasi kampus.';
      if (composerDraft.ciri.trim().length < 5) next.ciri = 'Deskripsi wajib diisi, minimal 5 karakter.';
      if (!composerDraft.idKategori) next.kategori = 'Pilih kategori barang.';
      if (!composerDraft.tanggal || composerDraft.tanggal > todayISO()) {
        next.tanggal = 'Tanggal wajib diisi dan tidak boleh di masa depan.';
      }
      if (!isValidKontak(composerDraft.kontak)) {
        next.kontak = 'Gunakan nomor HP (08xx / +62xx) atau email yang valid.';
      }

      setFieldError('nama', next.nama, 'Contoh: Tumbler stainless navy 600 ml');
      setFieldError('lokasi', next.lokasi, 'Pilih titik terdekat dari tempat kejadian.');
      setFieldError('ciri', next.ciri, 'Hindari mencantumkan PIN, kata sandi, atau kode rahasia.');
      setFieldError('kategori', next.kategori);
      setFieldError('tanggal', next.tanggal);
      setFieldError('kontak', next.kontak, 'Nomor HP atau email kampus. Hanya terlihat oleh petugas.');

      const order = ['nama', 'lokasi', 'ciri', 'kategori', 'tanggal', 'kontak'];
      const first = order.find((k) => next[k]);
      if (first || !loc) {
        if (first) root.querySelector(`#rf-${first}`)?.focus();
        return;
      }

      const submitBtn = root.querySelector('[data-composer-submit]');
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Menyimpan…';
      }

      const ok = await handlers.onSubmit(
        {
          tipe: composerDraft.tipe,
          id_kategori: composerDraft.idKategori,
          id_pelapor: composerDraft.idPelapor,
          nama_barang: composerDraft.nama.trim(),
          tanggal: composerDraft.tanggal,
          gedung: loc.gedung,
          lokasi: loc.lokasi,
          ciri: composerDraft.ciri.trim(),
          kontak: composerDraft.kontak.trim(),
          rawFile: composerDraft.rawFile,
          fotoRemoved: composerDraft.fotoRemoved,
        },
        state.editingReport?.id_laporan
      );

      if (ok) {
        resetComposerDraft();
      } else if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = state.editingReport ? 'Simpan perubahan' : 'Kirim laporan';
      }
    });
  }
}
