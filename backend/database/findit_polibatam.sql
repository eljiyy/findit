-- ============================================================================
-- FindIt Polibatam (PRO-13) — MySQL / MariaDB Schema & Seed Data
-- Compatible with MySQL 8.0+ and MariaDB 10.4+ (XAMPP)
-- ============================================================================

CREATE DATABASE IF NOT EXISTS `findit_polibatam`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `findit_polibatam`;

SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS `klaim_barang`;
DROP TABLE IF EXISTS `laporan_barang`;
DROP TABLE IF EXISTS `pelapor`;
DROP TABLE IF EXISTS `kategori_barang`;
DROP TABLE IF EXISTS `accounts`;

SET FOREIGN_KEY_CHECKS = 1;

-- ----------------------------------------------------------------------------
-- 1. Tabel accounts (Autentikasi Mahasiswa & Admin/Pos Keamanan)
-- ----------------------------------------------------------------------------
CREATE TABLE `accounts` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `nim` VARCHAR(30) NOT NULL,
  `nama` VARCHAR(120) NOT NULL,
  `email` VARCHAR(150) NOT NULL,
  `nohp` VARCHAR(30) NOT NULL DEFAULT '',
  `avatar_url` VARCHAR(255) NULL DEFAULT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `role` ENUM('mahasiswa', 'admin') NOT NULL DEFAULT 'mahasiswa',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_accounts_nim` (`nim`),
  UNIQUE KEY `uq_accounts_email` (`email`),
  KEY `idx_accounts_role` (`role`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 2. Tabel kategori_barang (Master Kategori)
-- ----------------------------------------------------------------------------
CREATE TABLE `kategori_barang` (
  `id_kategori` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `nama_kategori` VARCHAR(50) NOT NULL,
  `clay_key` ENUM('all', 'electronics', 'idcard', 'wallet', 'keys', 'tumbler', 'backpack', 'other') NOT NULL DEFAULT 'other',
  PRIMARY KEY (`id_kategori`),
  UNIQUE KEY `uq_kategori_nama` (`nama_kategori`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 3. Tabel pelapor (Master Pelapor)
-- ----------------------------------------------------------------------------
CREATE TABLE `pelapor` (
  `id_pelapor` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `nama` VARCHAR(120) NOT NULL,
  `nim` VARCHAR(30) NOT NULL,
  `kontak` VARCHAR(150) NOT NULL,
  PRIMARY KEY (`id_pelapor`),
  UNIQUE KEY `uq_pelapor_nim` (`nim`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 4. Tabel laporan_barang (Transaksi Laporan Kehilangan & Temuan)
-- ----------------------------------------------------------------------------
CREATE TABLE `laporan_barang` (
  `id_laporan` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `id_kategori` INT UNSIGNED NOT NULL,
  `id_pelapor` INT UNSIGNED NOT NULL,
  `tipe` ENUM('Hilang', 'Ditemukan') NOT NULL,
  `nama_barang` VARCHAR(160) NOT NULL,
  `tanggal` DATE NOT NULL,
  `gedung` ENUM('Gedung Utama', 'Techno', 'TA', 'RTF', 'Area Lainnya') NOT NULL,
  `lokasi` VARCHAR(180) NOT NULL,
  `ciri` TEXT NOT NULL,
  `status` ENUM('Aktif', 'Cocok/Ditemukan', 'Dikembalikan', 'Ditutup') NOT NULL DEFAULT 'Aktif',
  `verifikasi` ENUM('Menunggu', 'Valid', 'Tidak Valid') NOT NULL DEFAULT 'Menunggu',
  `catatan_admin` VARCHAR(255) NOT NULL DEFAULT '',
  `kontak` VARCHAR(150) NOT NULL,
  `foto` VARCHAR(255) NOT NULL DEFAULT '/images/bgpoltek.jpeg',
  `dibuat` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `bukti_pertanyaan` JSON NULL,
  PRIMARY KEY (`id_laporan`),
  KEY `idx_laporan_kategori` (`id_kategori`),
  KEY `idx_laporan_pelapor` (`id_pelapor`),
  KEY `idx_laporan_filter` (`tipe`, `status`, `gedung`, `tanggal`),
  CONSTRAINT `fk_laporan_kategori` FOREIGN KEY (`id_kategori`) REFERENCES `kategori_barang` (`id_kategori`) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_laporan_pelapor` FOREIGN KEY (`id_pelapor`) REFERENCES `pelapor` (`id_pelapor`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 5. Tabel klaim_barang (Pengajuan Klaim Kepemilikan & Verifikasi Checklist)
-- ----------------------------------------------------------------------------
CREATE TABLE `klaim_barang` (
  `id_klaim` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `kode` VARCHAR(20) NOT NULL,
  `id_laporan` INT UNSIGNED NOT NULL,
  `nim` VARCHAR(30) NOT NULL,
  `nama` VARCHAR(120) NOT NULL,
  `kontak` VARCHAR(150) NOT NULL DEFAULT '',
  `jawaban` JSON NOT NULL,
  `lampiran` VARCHAR(255) NULL,
  `lampiran_url` VARCHAR(255) NULL,
  `diajukan` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `status` ENUM('Menunggu', 'Disetujui', 'Ditolak') NOT NULL DEFAULT 'Menunggu',
  `skor` TINYINT UNSIGNED NOT NULL DEFAULT 50,
  `cek` JSON NOT NULL,
  `catatan` VARCHAR(255) NULL,
  `diputuskan` DATETIME NULL,
  PRIMARY KEY (`id_klaim`),
  KEY `idx_klaim_laporan` (`id_laporan`),
  KEY `idx_klaim_nim` (`nim`),
  KEY `idx_klaim_status` (`status`),
  CONSTRAINT `fk_klaim_laporan` FOREIGN KEY (`id_laporan`) REFERENCES `laporan_barang` (`id_laporan`) ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- SEED DATA
-- Demo Passwords (hashed with bcryptjs cost=10):
--   Admin (security@polibatam.ac.id / NIP 197901012008011001): admin123
--   Mahasiswa (33126057 Yusuf Fauzi, 3312601056 Fitra Luqmanul Safa, 3312501011, 3312501024): mhs123
-- ============================================================================

INSERT INTO `accounts` (`id`, `nim`, `nama`, `email`, `nohp`, `password_hash`, `role`) VALUES
  (1, '197901012008011001', 'Petugas Keamanan Polibatam', 'security@polibatam.ac.id', '081572877012', '$2a$10$KI.Ru1UxiO0KdBVXrItbbubLt8M/OHKntBd73OVhGj.lalpIoaFIe', 'admin'),
  (2, '3312501011', 'Rizky Pratama', 'rizky.pratama@students.polibatam.ac.id', '081234560011', '$2a$10$gRhskP/jriXOKcdapGkn2uS4mquf67xxXYtrIqc5VZN6fBVAjwVrG', 'mahasiswa'),
  (3, '3312501024', 'Nadia Putri', 'nadia.putri@students.polibatam.ac.id', '081377889900', '$2a$10$gRhskP/jriXOKcdapGkn2uS4mquf67xxXYtrIqc5VZN6fBVAjwVrG', 'mahasiswa'),
  (4, '33126057', 'Yusuf Fauzi', 'yusuf.fauzi@students.polibatam.ac.id', '081277665544', '$2a$10$gRhskP/jriXOKcdapGkn2uS4mquf67xxXYtrIqc5VZN6fBVAjwVrG', 'mahasiswa'),
  (5, '3312601056', 'Fitra Luqmanul Safa', 'fitra.safa@students.polibatam.ac.id', '081234560011', '$2a$10$gRhskP/jriXOKcdapGkn2uS4mquf67xxXYtrIqc5VZN6fBVAjwVrG', 'mahasiswa');

INSERT INTO `kategori_barang` (`id_kategori`, `nama_kategori`, `clay_key`) VALUES
  (1, 'Elektronik', 'electronics'),
  (2, 'Dokumen & Kartu', 'idcard'),
  (3, 'Dompet & Aksesori', 'wallet'),
  (4, 'Kendaraan & Kunci', 'keys'),
  (5, 'Botol & Tumbler', 'tumbler'),
  (6, 'Tas & Perlengkapan', 'backpack'),
  (7, 'Lainnya', 'other');

INSERT INTO `pelapor` (`id_pelapor`, `nama`, `nim`, `kontak`) VALUES
  (1, 'Fitra Luqmanul Safa', '3312601056', '081234560011'),
  (2, 'Hanifah', '3312501024', 'hanifah@students.polibatam.ac.id'),
  (3, 'Pamdal', '0000000001', '081572877012'),
  (4, 'Bagas Mahendra', '4312501008', '082170094412'),
  (5, 'Siti Aulia', '3312501049', '085264118820'),
  (6, 'Yusuf Fauzi', '33126057', '081277665544');

INSERT INTO `laporan_barang`
  (`id_laporan`, `id_kategori`, `id_pelapor`, `tipe`, `nama_barang`, `tanggal`, `gedung`, `lokasi`, `ciri`, `status`, `verifikasi`, `catatan_admin`, `kontak`, `foto`, `dibuat`, `bukti_pertanyaan`)
VALUES
  (1, 1, 3, 'Hilang', 'Laptop ASUS ROG Zephyrus G14', CURDATE(), 'Techno', 'Gedung Techno Lt. 5 · Meja Co-Working', 'Ada stiker naga kecil di sudut kanan casing hitam matte, charger USB-C 100W tertinggal di dalam sleeve abu-abu.', 'Aktif', 'Valid', '', '081572877012', '/images/Laptop.png', DATE_SUB(NOW(), INTERVAL 2 HOUR), '["Sebutkan wallpaper atau nama akun login pada layar laptop","Konfirmasi motif stiker di bagian cover belakang","Tunjukkan KTM aktif saat serah terima di Pos Security"]'),
  (2, 4, 1, 'Hilang', 'Kunci Motor Honda Vario + Remote', CURDATE(), 'Gedung Utama', 'Parkiran Timur · Gedung Utama', 'Gantungan karet karakter kucing oranye, terdapat satu kunci cadangan gembok warna perak.', 'Aktif', 'Valid', '', '081234560011', '/images/kunci-motor.png', DATE_SUB(NOW(), INTERVAL 5 HOUR), '["Cocokkan plat nomor atau STNK kendaraan di area parkir timur","Verifikasi warna gantungan kunci cadangan"]'),
  (3, 5, 4, 'Ditemukan', 'Tumbler Stainless Navy 600ml', DATE_SUB(CURDATE(), INTERVAL 1 DAY), 'TA', 'Perpustakaan TA Lt. 2 · Rak Referensi', 'Botol minum warna biru dongker matte dengan tutup handle, terdapat penyok halus di bagian alas bawah.', 'Aktif', 'Valid', '', '082170094412', '/images/tumbler.jpg', DATE_SUB(NOW(), INTERVAL 19 HOUR), '["Sebutkan isi minuman atau stiker/inisial tersembunyi di bawah botol","Konfirmasi perkiraan jam belajar di Perpustakaan TA"]'),
  (4, 3, 3, 'Ditemukan', 'Dompet Kulit Cokelat Tua', DATE_SUB(CURDATE(), INTERVAL 3 DAY), 'Gedung Utama', 'Kantin Gedung Utama — Meja Tengah', 'Kulit sintetis cokelat tua dengan jahitan benang kuning, berisi kartu ATM dan uang tunai.', 'Cocok/Ditemukan', 'Valid', '', '081572877012', '/images/dompet-kulit.png', DATE_SUB(NOW(), INTERVAL 72 HOUR), '["Sebutkan nama bank pada kartu ATM di dalam dompet","Cocokkan inisial/identitas KTP atau KTM yang tersimpan"]'),
  (5, 2, 2, 'Hilang', 'Kartu Mahasiswa (KTM) & Lanyard Navy', DATE_SUB(CURDATE(), INTERVAL 3 DAY), 'RTF', 'Gedung RTF Ruang Studio Multimedia', 'KTM Prodi Informatika dalam card holder kulit biru dongker, tali lanyard tenun warna navy.', 'Aktif', 'Valid', '', 'nadia.putri@students.polibatam.ac.id', '/images/ktm-card.jpg', DATE_SUB(NOW(), INTERVAL 84 HOUR), '["Verifikasi 10 digit NIM yang tercetak pada kartu","Tunjukkan SIM/KTP pemilik saat pengambilan"]'),
  (6, 1, 5, 'Ditemukan', 'Earbuds Putih Case Stiker Bintang', DATE_SUB(CURDATE(), INTERVAL 4 DAY), 'TA', 'Gedung TA Ruang Kelas 304', 'Charging case warna putih matte dengan tempelan stiker bintang kuning di kanan atas.', 'Aktif', 'Valid', '', '085264118820', '/images/earbuds.jpg', DATE_SUB(NOW(), INTERVAL 96 HOUR), '["Uji koneksi Bluetooth otomatis dengan smartphone pemilik","Konfirmasi kondisi earbud kiri/kanan di dalam case"]'),
  (7, 6, 3, 'Ditemukan', 'Tas Ransel Kanvas Charcoal', DATE_SUB(CURDATE(), INTERVAL 5 DAY), 'Techno', 'Lab Robotika Gedung Techno Lt. 2', 'Tas kanvas warna abu-abu gelap model flap, berisi buku catatan kuliah dan kabel jumper.', 'Aktif', 'Valid', '', '081572877012', '/images/backpack.jpg', DATE_SUB(NOW(), INTERVAL 120 HOUR), '["Sebutkan isi buku catatan dan perlengkapan lab di saku depan","Konfirmasi jadwal praktikum terakhir di Lab Robotika"]'),
  (8, 1, 1, 'Hilang', 'Powerbank 20.000mAh Hitam', DATE_SUB(CURDATE(), INTERVAL 6 DAY), 'Gedung Utama', 'Auditorium Gedung Utama', 'Bodi aluminium hitam ada label nama kecil terkelupas di bagian bawah, port USB-C ganda.', 'Aktif', 'Menunggu', '', '081234560011', '/images/bgpoltek.jpeg', DATE_SUB(NOW(), INTERVAL 144 HOUR), '["Sebutkan merek dan kabel bawaan powerbank"]'),
  (9, 2, 2, 'Hilang', 'Flashdisk SanDisk 64GB + Gantungan', DATE_SUB(CURDATE(), INTERVAL 8 DAY), 'RTF', 'Lab Rendering RTF Lantai 3', 'Flashdisk merah-hitam bertali biru bertuliskan nama folder tugas PBL-13.', 'Dikembalikan', 'Valid', '', 'nadia.putri@students.polibatam.ac.id', '/images/ktm-card.jpg', DATE_SUB(NOW(), INTERVAL 192 HOUR), '["Sebutkan daftar folder proyek di dalam drive"]'),
  (10, 4, 4, 'Ditemukan', 'Kunci Loker Lab Mekatronika #18', DATE_SUB(CURDATE(), INTERVAL 10 DAY), 'Techno', 'Koridor Workshop Gedung Techno', 'Kunci kecil berlabel angka 18 berwarna kuning dengan ring besi.', 'Aktif', 'Valid', '', '082170094412', '/images/kunci-motor.png', DATE_SUB(NOW(), INTERVAL 240 HOUR), '["Konfirmasi isi loker nomor 18 bersama teknisi lab"]'),
  (11, 5, 5, 'Hilang', 'Tumbler LocknLock Biru Langit', DATE_SUB(CURDATE(), INTERVAL 12 DAY), 'Gedung Utama', 'Lobby Utama Dekat Lift', 'Kapasitas 500ml, ada stiker bertuliskan Polibatam Innovation.', 'Ditutup', 'Valid', '', '085264118820', '/images/tumbler.jpg', DATE_SUB(NOW(), INTERVAL 288 HOUR), '[]'),
  (12, 3, 1, 'Hilang', 'Kacamata Frame Tipis Hitam', DATE_SUB(CURDATE(), INTERVAL 2 DAY), 'TA', 'Ruang Baca TA Lantai 1', 'Frame titanium hitam tipis dengan hardcase kain abu-abu.', 'Aktif', 'Valid', '', '081234560011', '/images/dompet-kulit.png', DATE_SUB(NOW(), INTERVAL 52 HOUR), '["Sebutkan ukuran minus lensa kiri dan kanan"]'),
  (13, 6, 3, 'Ditemukan', 'Payung Lipat Hitam', CURDATE(), 'Area Lainnya', 'Parkiran Motor Barat · Dekat Pos', 'Payung lipat hitam polos, gagang karet bertekstur, sarung kain abu-abu dengan resleting.', 'Aktif', 'Valid', '', '081572877012', '/images/bgpoltek.jpeg', DATE_SUB(NOW(), INTERVAL 3 HOUR), '[]'),
  (14, 4, 5, 'Hilang', 'Gantungan Kunci Rajut + 3 Kunci Kos', CURDATE(), 'Gedung Utama', 'Kantin Gedung Utama · Meja Dekat Kasir', 'Gantungan rajut berbentuk stroberi merah, berisi tiga kunci kos dan satu kunci gembok kecil berlabel A2.', 'Aktif', 'Valid', '', '085264118820', '/images/kunci-motor.png', DATE_SUB(NOW(), INTERVAL 40 MINUTE), '[]');

INSERT INTO `klaim_barang`
  (`id_klaim`, `kode`, `id_laporan`, `nim`, `nama`, `kontak`, `jawaban`, `lampiran`, `lampiran_url`, `diajukan`, `status`, `skor`, `cek`, `catatan`, `diputuskan`)
VALUES
  (1, 'CLM-001', 3, '33126057', 'Yusuf Fauzi', '081277665544', '[{"pertanyaan":"Ciri khusus apa yang tidak terlihat di foto?","jawaban":"Ada inisial \\"YF\\" kecil di bawah alas botol."},{"pertanyaan":"Kapan dan di mana terakhir Anda memilikinya?","jawaban":"Kamis sore sekitar 15.30 di Perpustakaan TA lantai 2, meja dekat rak referensi."},{"pertanyaan":"Detail apa yang hanya diketahui pemilik?","jawaban":"Berisi teh melati, ada penyok di sisi kanan bawah karena pernah jatuh."}]', 'foto-tumbler-lama.jpg', '/images/tumbler.jpg', DATE_SUB(NOW(), INTERVAL 40 MINUTE), 'Menunggu', 91, '{"ktm":false,"foto":false,"waktu":false,"saksi":false}', NULL, NULL),
  (2, 'CLM-002', 6, '33126057', 'Yusuf Fauzi', '081277665544', '[{"pertanyaan":"Ciri khusus apa yang tidak terlihat di foto?","jawaban":"Earbud kiri sedikit retak di bagian tangkai."},{"pertanyaan":"Kapan dan di mana terakhir Anda memilikinya?","jawaban":"Setelah kelas jam 10 di ruang 304 Gedung TA."},{"pertanyaan":"Detail apa yang hanya diketahui pemilik?","jawaban":"Nama perangkat Bluetooth-nya \\"Yusuf Buds\\"."}]', NULL, NULL, DATE_SUB(NOW(), INTERVAL 180 MINUTE), 'Menunggu', 64, '{"ktm":false,"foto":false,"waktu":false,"saksi":false}', NULL, NULL),
  (3, 'CLM-003', 7, '3312501011', 'Rizky Pratama', '081234560011', '[{"pertanyaan":"Ciri khusus apa yang tidak terlihat di foto?","jawaban":"Ada gantungan kunci bentuk roda gigi di resleting depan."},{"pertanyaan":"Kapan dan di mana terakhir Anda memilikinya?","jawaban":"Selesai praktikum robotika Selasa siang di Lab Robotika lantai 2."},{"pertanyaan":"Detail apa yang hanya diketahui pemilik?","jawaban":"Di saku depan ada multimeter kecil dan buku catatan sampul hijau."}]', 'foto-tas-kampus.jpg', '/images/backpack.jpg', DATE_SUB(NOW(), INTERVAL 300 MINUTE), 'Menunggu', 78, '{"ktm":false,"foto":false,"waktu":false,"saksi":false}', NULL, NULL),
  (4, 'CLM-004', 13, '3312501024', 'Nadia Putri', 'nadia.putri@students.polibatam.ac.id', '[{"pertanyaan":"Ciri khusus apa yang tidak terlihat di foto?","jawaban":"Gagangnya agak lengket."},{"pertanyaan":"Kapan dan di mana terakhir Anda memilikinya?","jawaban":"Pagi tadi di parkiran motor."},{"pertanyaan":"Detail apa yang hanya diketahui pemilik?","jawaban":"Payung warna hitam."}]', NULL, NULL, DATE_SUB(NOW(), INTERVAL 65 MINUTE), 'Menunggu', 55, '{"ktm":false,"foto":false,"waktu":false,"saksi":false}', NULL, NULL),
  (5, 'CLM-005', 10, '3312501049', 'Siti Aulia', '085264118820', '[{"pertanyaan":"Ciri khusus apa yang tidak terlihat di foto?","jawaban":"Label nomor 18 ditulis dengan spidol hitam di stiker kuning."},{"pertanyaan":"Kapan dan di mana terakhir Anda memilikinya?","jawaban":"Rabu pagi di koridor workshop Gedung Techno setelah praktik."},{"pertanyaan":"Detail apa yang hanya diketahui pemilik?","jawaban":"Isi loker 18: jas lab biru dan helm safety putih."}]', 'foto-kunci-loker.jpg', '/images/kunci-motor.png', DATE_SUB(NOW(), INTERVAL 1200 MINUTE), 'Menunggu', 86, '{"ktm":false,"foto":false,"waktu":false,"saksi":false}', NULL, NULL);
