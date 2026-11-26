import pool from '../config/db.js';
import { isValidKontak } from './authController.js';

const BUILDINGS = ['Gedung Utama', 'Techno', 'TA', 'RTF', 'Area Lainnya'];
const CLAY_KEYS = new Set(['all', 'electronics', 'idcard', 'wallet', 'keys', 'tumbler', 'backpack', 'other']);

function todayOffset(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/* ==================== KATEGORI CRUD ==================== */
export async function listKategori(_req, res, next) {
  try {
    const [rows] = await pool.query('SELECT id_kategori, nama_kategori, clay_key FROM kategori_barang ORDER BY id_kategori ASC');
    return res.json({ ok: true, data: rows });
  } catch (err) {
    return next(err);
  }
}

export async function createKategori(req, res, next) {
  try {
    const clean = String(req.body.nama_kategori || '').trim();
    const clayKey = CLAY_KEYS.has(req.body.clay_key) ? req.body.clay_key : 'other';
    if (!clean) return res.status(400).json({ ok: false, message: 'Nama kategori wajib diisi.' });
    if (clean.length > 50) return res.status(400).json({ ok: false, message: 'Nama kategori maksimal 50 karakter.' });

    const [dup] = await pool.query(
      'SELECT id_kategori FROM kategori_barang WHERE LOWER(nama_kategori) = ? LIMIT 1',
      [clean.toLowerCase()]
    );
    if (dup.length > 0) {
      return res.status(409).json({ ok: false, message: `Kategori "${clean}" sudah terdaftar.` });
    }

    const [ins] = await pool.query('INSERT INTO kategori_barang (nama_kategori, clay_key) VALUES (?, ?)', [
      clean,
      clayKey,
    ]);
    return res.status(201).json({
      ok: true,
      message: `Kategori "${clean}" berhasil ditambahkan.`,
      data: { id_kategori: ins.insertId, nama_kategori: clean, clay_key: clayKey },
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateKategori(req, res, next) {
  try {
    const id = Number(req.params.id);
    const clean = String(req.body.nama_kategori || '').trim();
    const clayKey = req.body.clay_key && CLAY_KEYS.has(req.body.clay_key) ? req.body.clay_key : null;

    if (!clean) return res.status(400).json({ ok: false, message: 'Nama kategori wajib diisi.' });
    if (clean.length > 50) return res.status(400).json({ ok: false, message: 'Nama kategori maksimal 50 karakter.' });

    const [dup] = await pool.query(
      'SELECT id_kategori FROM kategori_barang WHERE id_kategori <> ? AND LOWER(nama_kategori) = ? LIMIT 1',
      [id, clean.toLowerCase()]
    );
    if (dup.length > 0) {
      return res.status(409).json({ ok: false, message: `Kategori "${clean}" sudah digunakan.` });
    }

    const [result] = clayKey
      ? await pool.query('UPDATE kategori_barang SET nama_kategori = ?, clay_key = ? WHERE id_kategori = ?', [
          clean,
          clayKey,
          id,
        ])
      : await pool.query('UPDATE kategori_barang SET nama_kategori = ? WHERE id_kategori = ?', [clean, id]);

    if (result.affectedRows === 0) {
      return res.status(404).json({ ok: false, message: 'Kategori tidak ditemukan.' });
    }
    return res.json({ ok: true, message: 'Kategori berhasil diperbarui.' });
  } catch (err) {
    return next(err);
  }
}

export async function deleteKategori(req, res, next) {
  try {
    const id = Number(req.params.id);
    const [[usage]] = await pool.query('SELECT COUNT(*) AS cnt FROM laporan_barang WHERE id_kategori = ?', [id]);
    const usedCount = Number(usage?.cnt || 0);
    if (usedCount > 0) {
      return res.status(409).json({
        ok: false,
        message: `Penghapusan ditolak: kategori masih dipakai oleh ${usedCount} transaksi laporan.`,
      });
    }
    const [result] = await pool.query('DELETE FROM kategori_barang WHERE id_kategori = ?', [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ ok: false, message: 'Kategori tidak ditemukan.' });
    }
    return res.json({ ok: true, message: 'Kategori berhasil dihapus.' });
  } catch (err) {
    return next(err);
  }
}

/* ==================== PELAPOR CRUD ==================== */
export async function listPelapor(_req, res, next) {
  try {
    const [rows] = await pool.query('SELECT id_pelapor, nama, nim, kontak FROM pelapor ORDER BY id_pelapor ASC');
    return res.json({ ok: true, data: rows });
  } catch (err) {
    return next(err);
  }
}

export async function createPelapor(req, res, next) {
  try {
    const nama = String(req.body.nama || '').trim();
    const nim = String(req.body.nim || '').trim();
    const kontak = String(req.body.kontak || '').trim();

    if (!nama || !nim || !kontak) {
      return res.status(400).json({ ok: false, message: 'Nama, NIM, dan kontak pelapor wajib diisi.' });
    }
    if (!/^[A-Za-z0-9.-]{3,30}$/.test(nim)) {
      return res.status(400).json({
        ok: false,
        message: 'Format NIM tidak valid (3-30 karakter alfanumerik).',
      });
    }
    if (!isValidKontak(kontak)) {
      return res.status(400).json({
        ok: false,
        message: 'Kontak harus berupa nomor HP Indonesia (08xx / +62xx) atau email yang valid.',
      });
    }

    const [dup] = await pool.query('SELECT id_pelapor FROM pelapor WHERE nim = ? LIMIT 1', [nim]);
    if (dup.length > 0) {
      return res.status(409).json({ ok: false, message: `NIM ${nim} sudah terdaftar di tabel pelapor.` });
    }

    const [ins] = await pool.query('INSERT INTO pelapor (nama, nim, kontak) VALUES (?, ?, ?)', [
      nama,
      nim,
      kontak,
    ]);
    return res.status(201).json({
      ok: true,
      message: `Pelapor "${nama}" berhasil ditambahkan.`,
      data: { id_pelapor: ins.insertId, nama, nim, kontak },
    });
  } catch (err) {
    return next(err);
  }
}

export async function updatePelapor(req, res, next) {
  try {
    const id = Number(req.params.id);
    const nama = String(req.body.nama || '').trim();
    const nim = String(req.body.nim || '').trim();
    const kontak = String(req.body.kontak || '').trim();

    if (!nama || !nim || !kontak) {
      return res.status(400).json({ ok: false, message: 'Nama, NIM, dan kontak pelapor wajib diisi.' });
    }
    if (!isValidKontak(kontak)) {
      return res.status(400).json({
        ok: false,
        message: 'Kontak harus berupa nomor HP Indonesia (08xx / +62xx) atau email yang valid.',
      });
    }

    const [dup] = await pool.query('SELECT id_pelapor FROM pelapor WHERE id_pelapor <> ? AND nim = ? LIMIT 1', [
      id,
      nim,
    ]);
    if (dup.length > 0) {
      return res.status(409).json({ ok: false, message: `NIM ${nim} sudah digunakan pelapor lain.` });
    }

    const [result] = await pool.query('UPDATE pelapor SET nama = ?, nim = ?, kontak = ? WHERE id_pelapor = ?', [
      nama,
      nim,
      kontak,
      id,
    ]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ ok: false, message: 'Data pelapor tidak ditemukan.' });
    }
    return res.json({ ok: true, message: 'Data pelapor berhasil diperbarui.' });
  } catch (err) {
    return next(err);
  }
}

export async function deletePelapor(req, res, next) {
  try {
    const id = Number(req.params.id);
    const [[usage]] = await pool.query('SELECT COUNT(*) AS cnt FROM laporan_barang WHERE id_pelapor = ?', [id]);
    const usedCount = Number(usage?.cnt || 0);
    if (usedCount > 0) {
      return res.status(409).json({
        ok: false,
        message: `Penghapusan ditolak: pelapor masih memiliki ${usedCount} laporan di sistem.`,
      });
    }
    const [result] = await pool.query('DELETE FROM pelapor WHERE id_pelapor = ?', [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ ok: false, message: 'Data pelapor tidak ditemukan.' });
    }
    return res.json({ ok: true, message: 'Data pelapor berhasil dihapus.' });
  } catch (err) {
    return next(err);
  }
}

/* ==================== REKAP ANALYTICS & RESET SEED ==================== */
export async function getRekap(req, res, next) {
  try {
    const { fromDate = '', toDate = '' } = req.query;
    const where = [];
    const params = [];
    if (fromDate) {
      where.push('tanggal >= ?');
      params.push(String(fromDate));
    }
    if (toDate) {
      where.push('tanggal <= ?');
      params.push(String(toDate));
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const [rows] = await pool.query(`SELECT id_kategori, tipe, gedung, status, verifikasi FROM laporan_barang ${whereSql}`, params);
    const [katRows] = await pool.query('SELECT id_kategori, nama_kategori FROM kategori_barang ORDER BY id_kategori ASC');

    const total = rows.length;
    const aktif = rows.filter((r) => r.status === 'Aktif').length;
    const cocok = rows.filter((r) => r.status === 'Cocok/Ditemukan').length;
    const dikembalikan = rows.filter((r) => r.status === 'Dikembalikan').length;
    const ditutup = rows.filter((r) => r.status === 'Ditutup').length;
    const hilang = rows.filter((r) => r.tipe === 'Hilang').length;
    const ditemukan = rows.filter((r) => r.tipe === 'Ditemukan').length;
    const menungguVerifikasi = rows.filter((r) => r.verifikasi === 'Menunggu').length;
    const resolved = dikembalikan + ditutup;
    const resolutionRate = total > 0 ? Math.round((resolved / total) * 100) : 0;

    const byKategori = katRows.map((k) => ({
      id_kategori: k.id_kategori,
      nama_kategori: k.nama_kategori,
      count: rows.filter((r) => r.id_kategori === k.id_kategori).length,
    }));

    const byGedung = BUILDINGS.map((gedung) => ({
      gedung,
      count: rows.filter((r) => r.gedung === gedung).length,
    }));

    return res.json({
      ok: true,
      data: {
        total,
        aktif,
        cocok,
        dikembalikan,
        ditutup,
        hilang,
        ditemukan,
        menungguVerifikasi,
        resolutionRate,
        byKategori,
        byGedung,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function resetSeed(_req, res, next) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query('SET FOREIGN_KEY_CHECKS = 0');
    await conn.query('TRUNCATE TABLE klaim_barang');
    await conn.query('TRUNCATE TABLE laporan_barang');
    await conn.query('TRUNCATE TABLE pelapor');
    await conn.query('TRUNCATE TABLE kategori_barang');
    await conn.query('SET FOREIGN_KEY_CHECKS = 1');

    const kategoriSeed = [
      [1, 'Elektronik', 'electronics'],
      [2, 'Dokumen & Kartu', 'idcard'],
      [3, 'Dompet & Aksesori', 'wallet'],
      [4, 'Kendaraan & Kunci', 'keys'],
      [5, 'Botol & Tumbler', 'tumbler'],
      [6, 'Tas & Perlengkapan', 'backpack'],
    ];
    await conn.query('INSERT INTO kategori_barang (id_kategori, nama_kategori, clay_key) VALUES ?', [kategoriSeed]);

    const pelaporSeed = [
      [1, 'Rizky Pratama', '3312501011', '081234560011'],
      [2, 'Nadia Putri', '3312501024', 'nadia.putri@students.polibatam.ac.id'],
      [3, 'Petugas Keamanan Kampus', '0000000001', '081572877012'],
      [4, 'Bagas Mahendra', '4312501008', '082170094412'],
      [5, 'Siti Aulia', '3312501049', '085264118820'],
      [6, 'Yusuf Ramadhan', '33126057', '081277665544'],
    ];
    await conn.query('INSERT INTO pelapor (id_pelapor, nama, nim, kontak) VALUES ?', [pelaporSeed]);

    const hoursAgo = (h) => new Date(Date.now() - h * 3600000);
    const minsAgo = (m) => new Date(Date.now() - m * 60000);

    const laporanSeed = [
      [1, 1, 3, 'Hilang', 'Laptop ASUS ROG Zephyrus G14', todayOffset(0), 'Techno', 'Gedung Techno Lt. 5 · Meja Co-Working', 'Ada stiker naga kecil di sudut kanan casing hitam matte, charger USB-C 100W tertinggal di dalam sleeve abu-abu.', 'Aktif', 'Valid', '', '081572877012', '/images/Laptop.png', hoursAgo(2), JSON.stringify(['Sebutkan wallpaper atau nama akun login pada layar laptop', 'Konfirmasi motif stiker di bagian cover belakang', 'Tunjukkan KTM aktif saat serah terima di Pos Security'])],
      [2, 4, 1, 'Hilang', 'Kunci Motor Honda Vario + Remote', todayOffset(0), 'Gedung Utama', 'Parkiran Timur · Gedung Utama', 'Gantungan karet karakter kucing oranye, terdapat satu kunci cadangan gembok warna perak.', 'Aktif', 'Valid', '', '081234560011', '/images/kunci-motor.png', hoursAgo(5), JSON.stringify(['Cocokkan plat nomor atau STNK kendaraan di area parkir timur', 'Verifikasi warna gantungan kunci cadangan'])],
      [3, 5, 4, 'Ditemukan', 'Tumbler Stainless Navy 600ml', todayOffset(-1), 'TA', 'Perpustakaan TA Lt. 2 · Rak Referensi', 'Botol minum warna biru dongker matte dengan tutup handle, terdapat penyok halus di bagian alas bawah.', 'Aktif', 'Valid', '', '082170094412', '/images/tumbler.jpg', hoursAgo(19), JSON.stringify(['Sebutkan isi minuman atau stiker/inisial tersembunyi di bawah botol', 'Konfirmasi perkiraan jam belajar di Perpustakaan TA'])],
      [4, 3, 3, 'Ditemukan', 'Dompet Kulit Cokelat Tua', todayOffset(-3), 'Gedung Utama', 'Kantin Gedung Utama — Meja Tengah', 'Kulit sintetis cokelat tua dengan jahitan benang kuning, berisi kartu ATM dan uang tunai.', 'Cocok/Ditemukan', 'Valid', '', '081572877012', '/images/dompet-kulit.png', hoursAgo(72), JSON.stringify(['Sebutkan nama bank pada kartu ATM di dalam dompet', 'Cocokkan inisial/identitas KTP atau KTM yang tersimpan'])],
      [5, 2, 2, 'Hilang', 'Kartu Mahasiswa (KTM) & Lanyard Navy', todayOffset(-3), 'RTF', 'Gedung RTF Ruang Studio Multimedia', 'KTM Prodi Informatika dalam card holder kulit biru dongker, tali lanyard tenun warna navy.', 'Aktif', 'Valid', '', 'nadia.putri@students.polibatam.ac.id', '/images/ktm-card.jpg', hoursAgo(84), JSON.stringify(['Verifikasi 10 digit NIM yang tercetak pada kartu', 'Tunjukkan SIM/KTP pemilik saat pengambilan'])],
      [6, 1, 5, 'Ditemukan', 'Earbuds Putih Case Stiker Bintang', todayOffset(-4), 'TA', 'Gedung TA Ruang Kelas 304', 'Charging case warna putih matte dengan tempelan stiker bintang kuning di kanan atas.', 'Aktif', 'Valid', '', '085264118820', '/images/earbuds.jpg', hoursAgo(96), JSON.stringify(['Uji koneksi Bluetooth otomatis dengan smartphone pemilik', 'Konfirmasi kondisi earbud kiri/kanan di dalam case'])],
      [7, 6, 3, 'Ditemukan', 'Tas Ransel Kanvas Charcoal', todayOffset(-5), 'Techno', 'Lab Robotika Gedung Techno Lt. 2', 'Tas kanvas warna abu-abu gelap model flap, berisi buku catatan kuliah dan kabel jumper.', 'Aktif', 'Valid', '', '081572877012', '/images/backpack.jpg', hoursAgo(120), JSON.stringify(['Sebutkan isi buku catatan dan perlengkapan lab di saku depan', 'Konfirmasi jadwal praktikum terakhir di Lab Robotika'])],
      [8, 1, 1, 'Hilang', 'Powerbank 20.000mAh Hitam', todayOffset(-6), 'Gedung Utama', 'Auditorium Gedung Utama', 'Bodi aluminium hitam ada label nama kecil terkelupas di bagian bawah, port USB-C ganda.', 'Aktif', 'Menunggu', '', '081234560011', '/images/bgpoltek.jpeg', hoursAgo(144), JSON.stringify(['Sebutkan merek dan kabel bawaan powerbank'])],
      [9, 2, 2, 'Hilang', 'Flashdisk SanDisk 64GB + Gantungan', todayOffset(-8), 'RTF', 'Lab Rendering RTF Lantai 3', 'Flashdisk merah-hitam bertali biru bertuliskan nama folder tugas PBL-13.', 'Dikembalikan', 'Valid', '', 'nadia.putri@students.polibatam.ac.id', '/images/ktm-card.jpg', hoursAgo(192), JSON.stringify(['Sebutkan daftar folder proyek di dalam drive'])],
      [10, 4, 4, 'Ditemukan', 'Kunci Loker Lab Mekatronika #18', todayOffset(-10), 'Techno', 'Koridor Workshop Gedung Techno', 'Kunci kecil berlabel angka 18 berwarna kuning dengan ring besi.', 'Aktif', 'Valid', '', '082170094412', '/images/kunci-motor.png', hoursAgo(240), JSON.stringify(['Konfirmasi isi loker nomor 18 bersama teknisi lab'])],
      [11, 5, 5, 'Hilang', 'Tumbler LocknLock Biru Langit', todayOffset(-12), 'Gedung Utama', 'Lobby Utama Dekat Lift', 'Kapasitas 500ml, ada stiker bertuliskan Polibatam Innovation.', 'Ditutup', 'Valid', '', '085264118820', '/images/tumbler.jpg', hoursAgo(288), JSON.stringify([])],
      [12, 3, 1, 'Hilang', 'Kacamata Frame Tipis Hitam', todayOffset(-2), 'TA', 'Ruang Baca TA Lantai 1', 'Frame titanium hitam tipis dengan hardcase kain abu-abu.', 'Aktif', 'Valid', '', '081234560011', '/images/dompet-kulit.png', hoursAgo(52), JSON.stringify(['Sebutkan ukuran minus lensa kiri dan kanan'])],
      [13, 6, 3, 'Ditemukan', 'Payung Lipat Hitam', todayOffset(0), 'Area Lainnya', 'Parkiran Motor Barat · Dekat Pos', 'Payung lipat hitam polos, gagang karet bertekstur, sarung kain abu-abu dengan resleting.', 'Aktif', 'Valid', '', '081572877012', '/images/bgpoltek.jpeg', hoursAgo(3), JSON.stringify([])],
      [14, 4, 5, 'Hilang', 'Gantungan Kunci Rajut + 3 Kunci Kos', todayOffset(0), 'Gedung Utama', 'Kantin Gedung Utama · Meja Dekat Kasir', 'Gantungan rajut berbentuk stroberi merah, berisi tiga kunci kos dan satu kunci gembok kecil berlabel A2.', 'Aktif', 'Valid', '', '085264118820', '/images/kunci-motor.png', minsAgo(40), JSON.stringify([])],
    ];
    await conn.query(
      'INSERT INTO laporan_barang (id_laporan, id_kategori, id_pelapor, tipe, nama_barang, tanggal, gedung, lokasi, ciri, status, verifikasi, catatan_admin, kontak, foto, dibuat, bukti_pertanyaan) VALUES ?',
      [laporanSeed]
    );

    const qs = [
      'Ciri khusus apa yang tidak terlihat di foto?',
      'Kapan dan di mana terakhir Anda memilikinya?',
      'Detail apa yang hanya diketahui pemilik?',
    ];
    const cekKosong = JSON.stringify({ ktm: false, foto: false, waktu: false, saksi: false });
    const klaimSeed = [
      [1, 'CLM-001', 3, '33126057', 'Yusuf Ramadhan', '081277665544', JSON.stringify([{ pertanyaan: qs[0], jawaban: 'Ada inisial "YR" kecil di bawah alas botol.' }, { pertanyaan: qs[1], jawaban: 'Kamis sore sekitar 15.30 di Perpustakaan TA lantai 2, meja dekat rak referensi.' }, { pertanyaan: qs[2], jawaban: 'Berisi teh melati, ada penyok di sisi kanan bawah karena pernah jatuh.' }]), 'foto-tumbler-lama.jpg', '/images/tumbler.jpg', minsAgo(40), 'Menunggu', 91, cekKosong],
      [2, 'CLM-002', 6, '33126057', 'Yusuf Ramadhan', '081277665544', JSON.stringify([{ pertanyaan: qs[0], jawaban: 'Earbud kiri sedikit retak di bagian tangkai.' }, { pertanyaan: qs[1], jawaban: 'Setelah kelas jam 10 di ruang 304 Gedung TA.' }, { pertanyaan: qs[2], jawaban: 'Nama perangkat Bluetooth-nya "Yusuf Buds".' }]), null, null, minsAgo(180), 'Menunggu', 64, cekKosong],
      [3, 'CLM-003', 7, '3312501011', 'Rizky Pratama', '081234560011', JSON.stringify([{ pertanyaan: qs[0], jawaban: 'Ada gantungan kunci bentuk roda gigi di resleting depan.' }, { pertanyaan: qs[1], jawaban: 'Selesai praktikum robotika Selasa siang di Lab Robotika lantai 2.' }, { pertanyaan: qs[2], jawaban: 'Di saku depan ada multimeter kecil dan buku catatan sampul hijau.' }]), 'foto-tas-kampus.jpg', '/images/backpack.jpg', minsAgo(300), 'Menunggu', 78, cekKosong],
      [4, 'CLM-004', 13, '3312501024', 'Nadia Putri', 'nadia.putri@students.polibatam.ac.id', JSON.stringify([{ pertanyaan: qs[0], jawaban: 'Gagangnya agak lengket.' }, { pertanyaan: qs[1], jawaban: 'Pagi tadi di parkiran motor.' }, { pertanyaan: qs[2], jawaban: 'Payung warna hitam.' }]), null, null, minsAgo(65), 'Menunggu', 55, cekKosong],
      [5, 'CLM-005', 10, '3312501049', 'Siti Aulia', '085264118820', JSON.stringify([{ pertanyaan: qs[0], jawaban: 'Label nomor 18 ditulis dengan spidol hitam di stiker kuning.' }, { pertanyaan: qs[1], jawaban: 'Rabu pagi di koridor workshop Gedung Techno setelah praktik.' }, { pertanyaan: qs[2], jawaban: 'Isi loker 18: jas lab biru dan helm safety putih.' }]), 'foto-kunci-loker.jpg', '/images/kunci-motor.png', minsAgo(1200), 'Menunggu', 86, cekKosong],
    ];
    await conn.query(
      'INSERT INTO klaim_barang (id_klaim, kode, id_laporan, nim, nama, kontak, jawaban, lampiran, lampiran_url, diajukan, status, skor, cek) VALUES ?',
      [klaimSeed]
    );

    await conn.commit();
    return res.json({ ok: true, message: 'Database MySQL berhasil di-reset ke 14 dataset awal FindIt Polibatam.' });
  } catch (err) {
    await conn.rollback().catch(() => {});
    return next(err);
  } finally {
    conn.release();
  }
}
