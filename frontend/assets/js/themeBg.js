// Custom Background Studio & Live Theme Engine (persisted in localStorage: findit_bg_pref_v1)

export const BG_PREF_KEY = 'findit_bg_pref_v1';

export const DEFAULT_BG_PREF = {
  preset: 'stone-dot',
  customColor: '#F3F0EA',
  customImage: '',
  overlayOpacity: 35,
  overlayBlur: 4,
};

const VALID_PRESETS = new Set([
  'stone-dot',
  'campus-polibatam',
  'warm-alabaster',
  'sage-editorial',
  'midnight-espresso',
  'custom-color',
  'custom-image',
]);

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const SAFE_DATA_IMAGE_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

export function sanitizeBackgroundPref(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const preset = VALID_PRESETS.has(src.preset) ? src.preset : DEFAULT_BG_PREF.preset;
  const customColor = HEX_COLOR_RE.test(String(src.customColor || '').trim())
    ? String(src.customColor).trim()
    : DEFAULT_BG_PREF.customColor;

  const rawOp = Number(src.overlayOpacity ?? DEFAULT_BG_PREF.overlayOpacity);
  const overlayOpacity = Number.isFinite(rawOp)
    ? Math.min(85, Math.max(0, Math.round(rawOp)))
    : DEFAULT_BG_PREF.overlayOpacity;

  const rawBlur = Number(src.overlayBlur ?? DEFAULT_BG_PREF.overlayBlur);
  const overlayBlur = Number.isFinite(rawBlur)
    ? Math.min(16, Math.max(0, Math.round(rawBlur)))
    : DEFAULT_BG_PREF.overlayBlur;

  const rawImg = String(src.customImage || '').trim();
  const customImage = SAFE_DATA_IMAGE_RE.test(rawImg) ? rawImg : '';

  return {
    preset: preset === 'custom-image' && !customImage ? DEFAULT_BG_PREF.preset : preset,
    customColor,
    customImage,
    overlayOpacity,
    overlayBlur,
  };
}

export const BG_PRESETS = [
  {
    key: 'stone-dot',
    name: 'Stone Dot-Grid',
    badge: 'Default',
    desc: 'Parchment #F2EFE9 + titik arsitektur',
    dark: false,
    previewStyle:
      'background-color:#F2EFE9;background-image:radial-gradient(circle at 20% 0%,rgba(224,90,16,0.12),transparent 55%),radial-gradient(rgba(26,26,25,0.16) 1px,transparent 1px);background-size:100% 100%,10px 10px;',
  },
  {
    key: 'campus-polibatam',
    name: 'Kampus Polibatam',
    badge: 'Foto',
    desc: 'Wallpaper gedung Polibatam + overlay lembut',
    dark: false,
    previewStyle:
      'background-image:linear-gradient(135deg,rgba(242,239,233,0.45),rgba(28,25,23,0.35)),url("assets/images/bgpoltek.jpeg");background-size:cover;background-position:center;',
  },
  {
    key: 'warm-alabaster',
    name: 'Warm Alabaster',
    badge: 'Minimal',
    desc: 'Kanvas kertas bersih #FAF7F2 tanpa titik',
    dark: false,
    previewStyle: 'background-color:#FAF7F2;',
  },
  {
    key: 'sage-editorial',
    name: 'Sage Editorial',
    badge: 'Sejuk',
    desc: 'Nuansa sage lembut #E8EFEA + grid halus',
    dark: false,
    previewStyle:
      'background-color:#E8EFEA;background-image:radial-gradient(rgba(6,95,70,0.14) 1px,transparent 1px);background-size:10px 10px;',
  },
  {
    key: 'midnight-espresso',
    name: 'Midnight Espresso',
    badge: 'Dark',
    desc: 'Mode gelap #181615 + kartu #23201E',
    dark: true,
    previewStyle:
      'background-color:#181615;background-image:radial-gradient(circle at 20% 0%,rgba(224,90,16,0.18),transparent 55%),radial-gradient(rgba(250,247,242,0.1) 1px,transparent 1px);background-size:100% 100%,10px 10px;',
  },
];

export const COLOR_SWATCHES = [
  { hex: '#F2EFE9', label: 'Warm Stone' },
  { hex: '#FAF7F2', label: 'Alabaster' },
  { hex: '#EAE4DC', label: 'Sand Linen' },
  { hex: '#E8EFEA', label: 'Soft Sage' },
  { hex: '#EBF0F5', label: 'Mist Blue' },
  { hex: '#181615', label: 'Espresso Dark' },
];

export function isHexDark(hex) {
  const clean = String(hex || '').replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if ([r, g, b].some((n) => Number.isNaN(n))) return false;
  const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luma < 95;
}

export function loadBackgroundPref() {
  try {
    const raw = localStorage.getItem(BG_PREF_KEY);
    if (!raw) return { ...DEFAULT_BG_PREF };
    return sanitizeBackgroundPref(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_BG_PREF };
  }
}

export function saveBackgroundPref(pref) {
  const merged = sanitizeBackgroundPref({ ...DEFAULT_BG_PREF, ...(pref || {}) });
  try {
    localStorage.setItem(BG_PREF_KEY, JSON.stringify(merged));
    return { ok: true, pref: merged };
  } catch {
    return { ok: false, message: 'Gambar terlalu besar untuk penyimpanan browser. Gunakan file lebih kecil.' };
  }
}

export function applyBackgroundPref(prefInput = null) {
  const pref = sanitizeBackgroundPref(prefInput || loadBackgroundPref());
  const root = document.documentElement;
  if (!root) return pref;

  const preset = pref.preset;
  root.setAttribute('data-bg-preset', preset);

  const dark =
    preset === 'midnight-espresso' ||
    (preset === 'custom-color' && isHexDark(pref.customColor));
  const mode = dark ? 'dark' : 'light';
  root.setAttribute('data-theme', mode);
  root.setAttribute('data-theme-mode', mode);

  root.style.setProperty('--bg-custom-color', pref.customColor);
  root.style.setProperty('--bg-overlay-alpha', String(pref.overlayOpacity / 100));
  root.style.setProperty('--bg-overlay-blur', `${pref.overlayBlur}px`);

  if (preset === 'campus-polibatam') {
    root.style.setProperty('--bg-custom-image', 'url("assets/images/bgpoltek.jpeg")');
  } else if (preset === 'custom-image' && pref.customImage) {
    root.style.setProperty('--bg-custom-image', `url("${pref.customImage}")`);
  } else {
    root.style.setProperty('--bg-custom-image', 'none');
  }

  return pref;
}

export function resetBackgroundPref() {
  try {
    localStorage.removeItem(BG_PREF_KEY);
  } catch {
    // ignore
  }
  return applyBackgroundPref({ ...DEFAULT_BG_PREF });
}

/**
 * Compresses an uploaded image file cleanly to fit safely within localStorage quota
 * while maintaining crisp wallpaper quality (max 1600px width, JPEG/WEBP quality 0.82).
 */
export function compressWallpaperFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      if (typeof Image === 'undefined') {
        resolve(dataUrl);
        return;
      }
      const img = new Image();
      img.onerror = () => reject(new Error('File gambar tidak valid.'));
      img.onload = () => {
        const maxW = 1600;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        try {
          const compressed = canvas.toDataURL('image/jpeg', 0.82);
          resolve(compressed.length < dataUrl.length ? compressed : dataUrl);
        } catch {
          resolve(dataUrl);
        }
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}
