-- ============================================================================
-- DATABASE PROYEK PBL SEMESTER 1 (PRO-13)
-- Judul : FindIt Kampus — Aplikasi Temuan Barang Hilang di Lingkungan Kampus
-- Prodi : D3 Teknik Informatika - Politeknik Negeri Batam
-- ============================================================================

CREATE DATABASE IF NOT EXISTS `db_findit`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_general_ci;

USE `db_findit`;

-- Matikan pengecekan foreign key sementara saat mereset tabel lama
SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS `klaim_barang`;
DROP TABLE IF EXISTS `accounts`;
DROP TABLE IF EXISTS `laporan_barang`;
DROP TABLE IF EXISTS `pelapor`;
DROP TABLE IF EXISTS `kategori_barang`;
DROP TABLE IF EXISTS `users`;

SET FOREIGN_KEY_CHECKS = 1;

-- ============================================================================
-- 1. TABEL USERS (Untuk Login & Pembagian Hak Akses Admin vs Mahasiswa)
-- ============================================================================
CREATE TABLE `users` (
  `id_user` INT AUTO_INCREMENT PRIMARY KEY,
  `nama` VARCHAR(100) NOT NULL,
  `nim` VARCHAR(20) DEFAULT NULL,
  `username` VARCHAR(50) NOT NULL UNIQUE,
  `password` VARCHAR(255) NOT NULL,
  `role` ENUM('admin', 'mahasiswa') NOT NULL DEFAULT 'mahasiswa'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Akun Demo Siap Pakai:
-- 1) Petugas / Admin   -> username: admin     | password: admin123
-- 2) Pelapor/Mahasiswa -> username: mahasiswa | password: mhs123 (NIM: 3312601057)
-- 3) Mahasiswa Kedua   -> username: fitra     | password: mhs123 (NIM: 3312601056)
-- Catatan: Password disimpan ter-hash menggunakan bcrypt standar PHP password_hash()
INSERT INTO `users` (`id_user`, `nama`, `nim`, `username`, `password`, `role`) VALUES
  (1, 'Petugas Pos Keamanan', '19850101', 'admin', '$2a$10$KI.Ru1UxiO0KdBVXrItbbubLt8M/OHKntBd73OVhGj.lalpIoaFIe', 'admin'),
  (2, 'Yusuf Fauzi', '3312601057', 'mahasiswa', '$2a$10$gRhskP/jriXOKcdapGkn2uS4mquf67xxXYtrIqc5VZN6fBVAjwVrG', 'mahasiswa'),
  (3, 'Fitra Luqmanul Safa', '3312601056', 'fitra', '$2a$10$gRhskP/jriXOKcdapGkn2uS4mquf67xxXYtrIqc5VZN6fBVAjwVrG', 'mahasiswa');

-- ============================================================================
-- 2. TABEL KATEGORI_BARANG (Data Master Kategori)
-- ============================================================================
CREATE TABLE `kategori_barang` (
  `id_kategori` INT AUTO_INCREMENT PRIMARY KEY,
  `nama_kategori` VARCHAR(50) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO `kategori_barang` (`id_kategori`, `nama_kategori`) VALUES
  (1, 'Elektronik'),
  (2, 'Dompet & Kartu'),
  (3, 'Kunci'),
  (4, 'Alat Tulis & Buku'),
  (5, 'Botol & Tempat Makan'),
  (6, 'Aksesoris');

-- ============================================================================
-- 3. TABEL PELAPOR (Data Master Pelapor)
-- ============================================================================
CREATE TABLE `pelapor` (
  `id_pelapor` INT AUTO_INCREMENT PRIMARY KEY,
  `nama` VARCHAR(100) NOT NULL,
  `nim` VARCHAR(20) NOT NULL,
  `kontak` VARCHAR(50) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO `pelapor` (`id_pelapor`, `nama`, `nim`, `kontak`) VALUES
  (1, 'Yusuf Fauzi', '3312601057', '081277665544'),
  (2, 'Fitra Luqmanul Safa', '3312601056', '081234560011'),
  (3, 'Nadia Putri', '3312501024', '081377889900'),
  (4, 'Rizky Pratama', '3312501011', '082170094412'),
  (5, 'Siti Aulia', '3312501049', '085264118820'),
  (6, 'Bagas Mahendra', '4312501008', '081365442211'),
  (7, 'Pos Keamanan Polibatam', '19850101', '081572877012');

-- ============================================================================
-- 4. TABEL LAPORAN_BARANG (Tabel Transaksi Utama - 20 Data Uji Realistis)
-- ============================================================================
CREATE TABLE `laporan_barang` (
  `id_laporan` INT AUTO_INCREMENT PRIMARY KEY,
  `id_kategori` INT NOT NULL,
  `id_pelapor` INT NOT NULL,
  `tipe` ENUM('Hilang', 'Ditemukan') NOT NULL,
  `nama_barang` VARCHAR(120) NOT NULL,
  `tanggal` DATE NOT NULL,
  `lokasi` VARCHAR(150) NOT NULL,
  `ciri` TEXT NOT NULL,
  `status` ENUM('Aktif', 'Cocok/Ditemukan', 'Dikembalikan', 'Ditutup') NOT NULL DEFAULT 'Aktif',
  CONSTRAINT `fk_laporan_kategori`
    FOREIGN KEY (`id_kategori`) REFERENCES `kategori_barang` (`id_kategori`)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_laporan_pelapor`
    FOREIGN KEY (`id_pelapor`) REFERENCES `pelapor` (`id_pelapor`)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 20 Data Dummy Realistis Lingkungan Kampus Politeknik Negeri Batam
INSERT INTO `laporan_barang`
  (`id_laporan`, `id_kategori`, `id_pelapor`, `tipe`, `nama_barang`, `tanggal`, `lokasi`, `ciri`, `status`)
VALUES
  (1, 2, 1, 'Hilang', 'KTM Polibatam & Lanyard Biru', '2026-12-14', 'Gedung Utama', 'KTM Prodi D3 Teknik Informatika atas nama Yusuf Fauzi di dalam card holder plastik transparan bertali biru.', 'Aktif'),
  (2, 3, 2, 'Hilang', 'Kunci Motor Honda PCX + Remote', '2026-12-14', 'Parkiran Motor', 'Remote keyless hitam dengan gantungan karet logo Honda dan satu kunci gembok cakram warna perak.', 'Aktif'),
  (3, 5, 7, 'Ditemukan', 'Tumbler Stainless Hitam 600ml', '2026-12-13', 'Perpustakaan', 'Botol minum warna hitam doff ditemukan di meja baca lantai 2, ada sedikit goresan di bagian tutup.', 'Aktif'),
  (4, 1, 3, 'Hilang', 'Charger Laptop Type-C 65W Lenovo', '2026-12-13', 'Lab Komputer', 'Adaptor warna hitam persegi panjang dengan pengikat kabel velcro abu-abu di Ruang Lab 302.', 'Cocok/Ditemukan'),
  (5, 2, 7, 'Ditemukan', 'Dompet Kulit Cokelat Tua', '2026-12-12', 'Kantin Kampus', 'Dompet lipat kulit sintetis cokelat tua ditemukan di meja tengah kantin, berisi beberapa kartu dan uang tunai.', 'Cocok/Ditemukan'),
  (6, 1, 4, 'Hilang', 'Flashdisk SanDisk 32GB Merah Hitam', '2026-12-12', 'Lab Komputer', 'Flashdisk model geser warna merah-hitam bertali gantungan kecil warna kuning berisi tugas pemrograman web.', 'Dikembalikan'),
  (7, 4, 1, 'Hilang', 'Buku Catatan Basis Data & Map Biru', '2026-12-11', 'Gedung Utama', 'Map plastik biru berisi modul praktikum SQL dan buku tulis sampul cokelat bertuliskan inisial YF.', 'Aktif'),
  (8, 1, 5, 'Ditemukan', 'TWS Earbuds Putih Case Polos', '2026-12-11', 'Perpustakaan', 'Case earphone wireless warna putih bersih ditemukan di dekat stopkontak area diskusi perpustakaan.', 'Aktif'),
  (9, 6, 2, 'Hilang', 'Kacamata Minus Frame Hitam Tipis', '2026-12-10', 'Gedung Techno', 'Frame besi hitam tipis disimpan di dalam kotak kacamata kain warna abu-abu resleting.', 'Cocok/Ditemukan'),
  (10, 3, 6, 'Ditemukan', 'Kunci Loker Praktikum Nomor 14', '2026-12-10', 'Gedung Techno', 'Kunci kecil dengan gantungan akrilik kuning bertuliskan angka 14 ditemukan di koridor lantai 1.', 'Aktif'),
  (11, 1, 1, 'Ditemukan', 'Mouse Wireless Logitech M220 Hitam', '2026-12-09', 'Lab Komputer', 'Mouse wireless hitam tertinggal di meja pojok belakang Lab Komputer, USB receiver masih menempel di bawah.', 'Dikembalikan'),
  (12, 5, 3, 'Hilang', 'Kotak Makan Tupperware Ungu', '2026-12-09', 'Kantin Kampus', 'Kotak bekal persegi warna ungu transparan lengkap dengan sendok garpu plastik di dalamnya.', 'Ditutup'),
  (13, 6, 4, 'Hilang', 'Jam Tangan Casio Digital Hitam', '2026-12-08', 'Gedung Utama', 'Jam tangan digital karet hitam dilepas saat wudhu di mushola lantai 1 Gedung Utama.', 'Aktif'),
  (14, 4, 7, 'Ditemukan', 'Kalkulator Ilmiah Casio fx-991EX', '2026-12-08', 'Gedung Utama', 'Kalkulator scientific warna hitam-putih dengan tutup geser, ditemukan di kursi ruang kelas GU-405.', 'Dikembalikan'),
  (15, 2, 5, 'Hilang', 'Kartu Akses Parkir & STNK Motor Beat', '2026-12-07', 'Parkiran Motor', 'Tersimpan di dalam dompet STNK kulit hitam kecil dengan gantungan ring besi.', 'Aktif'),
  (16, 6, 7, 'Ditemukan', 'Helm Half Face Hitam Doff Kaca Bening', '2026-12-06', 'Parkiran Motor', 'Helm warna hitam polos ukuran L tertinggal di spion motor deretan parkir timur hingga malam hari.', 'Aktif'),
  (17, 4, 6, 'Ditemukan', 'Buku Teks Algoritma dan Pemrograman', '2026-12-05', 'Perpustakaan', 'Buku cetak bersampul biru tua dengan pembatas kertas hijau di halaman Bab 4.', 'Dikembalikan'),
  (18, 1, 2, 'Hilang', 'Kabel Data USB-C Braided 1 Meter', '2026-12-04', 'Lab Komputer', 'Kabel charger bahan nilon rajut warna abu-abu gelap merek Baseus.', 'Ditutup'),
  (19, 3, 3, 'Hilang', 'Gantungan Kunci Rajut + 2 Kunci Kos', '2026-12-03', 'Kantin Kampus', 'Gantungan rajut bentuk stroberi merah dengan dua anak kunci pintu kos.', 'Aktif'),
  (20, 5, 4, 'Ditemukan', 'Tumbler Plastik Biru Muda 500ml', '2026-12-02', 'Gedung Techno', 'Botol minum plastik biru muda bertali pegangan pendek ditemukan di tangga lantai 3 Gedung Techno.', 'Ditutup');
