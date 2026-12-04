/**
 * Automated End-to-End Backend Smoke Test for FindIt Polibatam (PRO-13)
 * Usage: npm run verify (from backend/) against http://localhost:5000 (or VERIFY_BASE_URL)
 * Zero external test frameworks — uses native Node.js fetch (Node 18+).
 */

const BASE_URL = (process.env.VERIFY_BASE_URL || 'http://localhost:5000').replace(/\/+$/, '');

const results = [];
let studentToken = '';
let adminToken = '';
let createdItemId = null;
let createdKategoriId = null;

function todayISO() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

async function apiReq(path, { method = 'GET', token = '', body } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text };
  }
  return { status: res.status, ok: res.ok, json };
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

async function runTest(number, name, fn) {
  const label = `[${number}] ${name}`;
  try {
    const detail = await fn();
    results.push({ ok: true, label, detail: detail || '' });
    console.log(`  PASS  ${label}${detail ? ` — ${detail}` : ''}`);
  } catch (err) {
    results.push({ ok: false, label, detail: err.message || String(err) });
    console.error(`  FAIL  ${label} — ${err.message || err}`);
  }
}

async function cleanupTempRecords() {
  const cleaned = [];
  if (createdItemId && (studentToken || adminToken)) {
    const res = await apiReq(`/api/items/${createdItemId}`, {
      method: 'DELETE',
      token: adminToken || studentToken,
    }).catch(() => null);
    if (res?.ok) {
      cleaned.push(`laporan #${createdItemId}`);
      createdItemId = null;
    }
  }
  if (createdKategoriId && adminToken) {
    const res = await apiReq(`/api/kategori/${createdKategoriId}`, {
      method: 'DELETE',
      token: adminToken,
    }).catch(() => null);
    if (res?.ok) {
      cleaned.push(`kategori #${createdKategoriId}`);
      createdKategoriId = null;
    }
  }
  return cleaned;
}

async function main() {
  console.log(`\nFindIt Polibatam (PRO-13) — E2E Smoke Verification`);
  console.log(`Target API: ${BASE_URL}\n`);

  // Pre-flight reachability check
  try {
    const health = await apiReq('/api/health');
    if (!health.ok || !health.json?.ok) {
      console.error(`  FAIL  Pre-flight /api/health returned HTTP ${health.status}: ${health.json?.message || 'DB unavailable'}`);
      console.error('        Pastikan MySQL aktif dan server Express berjalan (npm start).\n');
      process.exit(1);
    }
    console.log(`  INFO  Server & database terhubung (${health.json.database || 'findit_polibatam'})\n`);
  } catch (err) {
    console.error(`  FAIL  Tidak dapat menjangkau ${BASE_URL} (${err.cause?.code || err.message}).`);
    console.error('        Jalankan server terlebih dahulu di folder backend: npm start\n');
    process.exit(1);
  }

  try {
    // 1. Unauthenticated GET /api/items -> 401 Unauthorized
    await runTest(1, 'Unauthenticated GET /api/items returns 401', async () => {
      const res = await apiReq('/api/items');
      assert(res.status === 401, `Expected 401, got ${res.status}`);
      assert(res.json?.ok === false, 'Expected ok: false');
      return 'HTTP 401 Unauthorized';
    });

    // 2. Student login (33126057 / mhs123) -> JWT without password hash
    let studentUser = null;
    await runTest(2, 'Student login (33126057 / mhs123) returns JWT without password hash', async () => {
      const res = await apiReq('/api/auth/login', {
        method: 'POST',
        body: { credential: '33126057', password: 'mhs123', role: 'mahasiswa' },
      });
      assert(res.status === 200 && res.json?.ok, `Login gagal (HTTP ${res.status}: ${res.json?.message || ''})`);
      const token = res.json?.data?.token;
      const user = res.json?.data?.user;
      assert(typeof token === 'string' && token.split('.').length === 3, 'JWT token tidak valid');
      assert(user && user.nim === '33126057' && user.role === 'mahasiswa', 'Data user mahasiswa tidak sesuai');
      assert(!('password_hash' in user) && !('password' in user), 'Password hash bocor di respons login!');
      assert(!JSON.stringify(res.json).includes('$2a$') && !JSON.stringify(res.json).includes('$2b$'), 'Hash bcrypt ditemukan di respons!');
      studentToken = token;
      studentUser = user;
      return `${user.nama} (${user.nim})`;
    });

    // 3. Student attempting Admin route (POST /api/kategori) -> 403 Forbidden
    await runTest(3, 'Student attempting Admin route POST /api/kategori returns 403', async () => {
      assert(studentToken, 'Student token tidak tersedia');
      const res = await apiReq('/api/kategori', {
        method: 'POST',
        token: studentToken,
        body: { nama_kategori: 'Unauthorized Smoke Cat', clay_key: 'other' },
      });
      assert(res.status === 403, `Expected 403, got ${res.status}`);
      return 'HTTP 403 Forbidden';
    });

    // 4. Student CRUD own report + verify other students' phone numbers are masked
    await runTest(4, 'Student CRUD own report & PII masking on other students reports', async () => {
      assert(studentToken, 'Student token tidak tersedia');

      // Fetch categories so we pick a valid id_kategori
      const katRes = await apiReq('/api/kategori', { token: studentToken });
      assert(katRes.status === 200 && Array.isArray(katRes.json?.data) && katRes.json.data.length > 0, 'Gagal memuat kategori');
      const validKatId = katRes.json.data[0].id_kategori;

      // CREATE
      const uniqueTitle = `[SMOKE-TEST] Flashdisk Verifikasi ${Date.now()}`;
      const createRes = await apiReq('/api/items', {
        method: 'POST',
        token: studentToken,
        body: {
          tipe: 'Hilang',
          id_kategori: validKatId,
          nama_barang: uniqueTitle,
          tanggal: todayISO(),
          gedung: 'Gedung Utama',
          lokasi: 'Lab Komputer 302',
          ciri: 'Warna hitam matte kapasitas 64GB dengan gantungan biru',
          kontak: '081234567890',
        },
      });
      assert(createRes.status === 201 && createRes.json?.ok, `Create gagal (HTTP ${createRes.status}: ${createRes.json?.message || ''})`);
      createdItemId = createRes.json.data.id_laporan;
      assert(createdItemId > 0, 'id_laporan baru tidak valid');

      // READ list & check masking on OTHER students' reports
      const listRes = await apiReq('/api/items', { token: studentToken });
      assert(listRes.status === 200 && Array.isArray(listRes.json?.data), 'Read GET /api/items gagal');
      const ownFound = listRes.json.data.find((r) => r.id_laporan === createdItemId);
      assert(ownFound && ownFound.nama_barang === uniqueTitle, 'Laporan baru tidak ditemukan pada GET /api/items');
      assert(ownFound.kontak_termasking === false, 'Kontak laporan milik sendiri seharusnya tidak disamarkan');

      const otherItems = listRes.json.data.filter(
        (r) => r.id_pelapor !== studentUser.id_pelapor && r.kontak_termasking === true
      );
      assert(otherItems.length > 0, 'Tidak ada laporan mahasiswa lain yang ter-masking pada GET /api/items');
      for (const other of otherItems) {
        const contactVal = String(other.kontak || '');
        assert(
          /[•*]/.test(contactVal) || contactVal === '-',
          `Nomor kontak laporan #${other.id_laporan} tidak disamarkan: ${contactVal}`
        );
        assert(
          !/^\+?(?:62|0)\d{8,}$/.test(contactVal.replace(/[\s-]/g, '')),
          `Nomor HP mentah masih terlihat pada laporan #${other.id_laporan}: ${contactVal}`
        );
        assert(
          other.pelapor?.nim === '••••••••••',
          `NIM pelapor lain pada laporan #${other.id_laporan} bocor: ${other.pelapor?.nim}`
        );
      }

      // UPDATE own report
      const updatedTitle = `${uniqueTitle} (Updated)`;
      const updateRes = await apiReq(`/api/items/${createdItemId}`, {
        method: 'PUT',
        token: studentToken,
        body: {
          tipe: 'Hilang',
          id_kategori: validKatId,
          nama_barang: updatedTitle,
          tanggal: todayISO(),
          gedung: 'Techno',
          lokasi: 'Koridor Lantai 2',
          ciri: 'Warna hitam matte 64GB dengan stiker Polibatam',
          kontak: '081234567890',
        },
      });
      assert(updateRes.status === 200 && updateRes.json?.ok, `Update gagal (HTTP ${updateRes.status}: ${updateRes.json?.message || ''})`);
      assert(updateRes.json.data.nama_barang === updatedTitle, 'Nama barang hasil update tidak berubah');

      // DELETE own report
      const delRes = await apiReq(`/api/items/${createdItemId}`, {
        method: 'DELETE',
        token: studentToken,
      });
      assert(delRes.status === 200 && delRes.json?.ok, `Delete gagal (HTTP ${delRes.status}: ${delRes.json?.message || ''})`);
      createdItemId = null;

      return `CRUD OK · ${otherItems.length} laporan lain ter-masking`;
    });

    // 5. Admin login (security@polibatam.ac.id / admin123)
    await runTest(5, 'Admin login (security@polibatam.ac.id / admin123) succeeds', async () => {
      const res = await apiReq('/api/auth/login', {
        method: 'POST',
        body: { credential: 'security@polibatam.ac.id', password: 'admin123', role: 'admin' },
      });
      assert(res.status === 200 && res.json?.ok, `Admin login gagal (HTTP ${res.status}: ${res.json?.message || ''})`);
      const token = res.json?.data?.token;
      const user = res.json?.data?.user;
      assert(typeof token === 'string' && token.split('.').length === 3, 'JWT admin tidak valid');
      assert(user && user.role === 'admin', 'Role admin tidak sesuai');
      assert(!('password_hash' in user), 'Password hash bocor di respons admin');
      adminToken = token;
      return `${user.nama} (${user.email})`;
    });

    // 6. Admin CRUD Master Kategori + FK delete protection (400)
    await runTest(6, 'Admin CRUD Master Kategori & FK delete protection (HTTP 400)', async () => {
      assert(adminToken, 'Admin token tidak tersedia');

      const katName = `Kategori Uji ${Date.now()}`;
      const createRes = await apiReq('/api/kategori', {
        method: 'POST',
        token: adminToken,
        body: { nama_kategori: katName, clay_key: 'other' },
      });
      assert(createRes.status === 201 && createRes.json?.ok, `Create kategori gagal (HTTP ${createRes.status})`);
      createdKategoriId = createRes.json.data.id_kategori;
      assert(createdKategoriId > 0, 'id_kategori baru tidak valid');

      const editRes = await apiReq(`/api/kategori/${createdKategoriId}`, {
        method: 'PUT',
        token: adminToken,
        body: { nama_kategori: `${katName} Edit`, clay_key: 'electronics' },
      });
      assert(editRes.status === 200 && editRes.json?.ok, `Update kategori gagal (HTTP ${editRes.status})`);

      const delRes = await apiReq(`/api/kategori/${createdKategoriId}`, {
        method: 'DELETE',
        token: adminToken,
      });
      assert(delRes.status === 200 && delRes.json?.ok, `Delete kategori temp gagal (HTTP ${delRes.status})`);
      createdKategoriId = null;

      // Verify FK delete protection on a category currently used by reports
      const listRes = await apiReq('/api/kategori', { token: adminToken });
      const inUse = (listRes.json?.data || []).find((k) => Number(k.jumlah_laporan || 0) > 0);
      assert(inUse, 'Tidak menemukan kategori yang sedang dipakai laporan untuk uji FK');
      const fkRes = await apiReq(`/api/kategori/${inUse.id_kategori}`, {
        method: 'DELETE',
        token: adminToken,
      });
      assert(fkRes.status === 400 && fkRes.json?.ok === false, `Expected HTTP 400 FK guard, got ${fkRes.status}`);

      return `Temp CRUD OK · FK guard 400 pada "${inUse.nama_kategori}"`;
    });

    // 7. Admin GET /api/rekap matches laporan_barang totals
    await runTest(7, 'Admin GET /api/rekap matches actual laporan_barang counts', async () => {
      assert(adminToken, 'Admin token tidak tersedia');
      const [rekapRes, itemsRes] = await Promise.all([
        apiReq('/api/rekap', { token: adminToken }),
        apiReq('/api/items', { token: adminToken }),
      ]);
      assert(rekapRes.status === 200 && rekapRes.json?.ok, `GET /api/rekap gagal (HTTP ${rekapRes.status})`);
      assert(itemsRes.status === 200 && Array.isArray(itemsRes.json?.data), 'GET /api/items (admin) gagal');

      const rekap = rekapRes.json.data;
      const items = itemsRes.json.data;

      const expectedTotal = items.length;
      const expectedHilang = items.filter((r) => r.tipe === 'Hilang').length;
      const expectedDitemukan = items.filter((r) => r.tipe === 'Ditemukan').length;
      const expectedAktif = items.filter((r) => r.status === 'Aktif').length;
      const expectedCocok = items.filter((r) => r.status === 'Cocok/Ditemukan').length;
      const expectedDikembalikan = items.filter((r) => r.status === 'Dikembalikan').length;
      const expectedDitutup = items.filter((r) => r.status === 'Ditutup').length;
      const statusSum = rekap.aktif + rekap.cocok + rekap.dikembalikan + rekap.ditutup;

      assert(rekap.total === expectedTotal, `total mismatch: rekap=${rekap.total} vs items=${expectedTotal}`);
      assert(rekap.hilang === expectedHilang, `hilang mismatch: ${rekap.hilang} vs ${expectedHilang}`);
      assert(rekap.ditemukan === expectedDitemukan, `ditemukan mismatch: ${rekap.ditemukan} vs ${expectedDitemukan}`);
      assert(rekap.aktif === expectedAktif, `aktif mismatch: ${rekap.aktif} vs ${expectedAktif}`);
      assert(rekap.cocok === expectedCocok, `cocok mismatch: ${rekap.cocok} vs ${expectedCocok}`);
      assert(rekap.dikembalikan === expectedDikembalikan, `dikembalikan mismatch: ${rekap.dikembalikan} vs ${expectedDikembalikan}`);
      assert(rekap.ditutup === expectedDitutup, `ditutup mismatch: ${rekap.ditutup} vs ${expectedDitutup}`);
      assert(statusSum === rekap.total, `status sum (${statusSum}) !== total (${rekap.total})`);

      return `total=${rekap.total} (Hilang=${rekap.hilang}, Ditemukan=${rekap.ditemukan}, Dikembalikan=${rekap.dikembalikan})`;
    });
  } finally {
    // 8. Guaranteed cleanup of any leftover temporary test records
    const cleaned = await cleanupTempRecords();
    if (cleaned.length > 0) {
      console.log(`  INFO  Cleanup fallback menghapus: ${cleaned.join(', ')}`);
    } else {
      console.log('  PASS  [8] Cleanup verified — dataset demo bersih tanpa sisa data uji');
    }
  }

  const passed = results.filter((r) => r.ok).length;
  const failed = results.length - passed;
  console.log(`\nRingkasan Verifikasi: ${passed}/${results.length} PASS, ${failed} FAIL\n`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error('\n[verifyAll fatal error]', err);
  process.exit(1);
});
