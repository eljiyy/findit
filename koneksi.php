<?php
// ============================================================================
// FILE: koneksi.php
// Fungsi: Koneksi ke database MySQL (db_findit) dan fungsi bantu sederhana
//         untuk seluruh halaman FindIt Kampus (PRO-13).
// ============================================================================

// 1. Jalankan session agar data login dan pesan notifikasi bisa disimpan
if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

// 2. Pengaturan koneksi database MySQL XAMPP
$db_host = "localhost";
$db_user = "root";
$db_pass = "";
$db_name = "db_findit";

// 3. Hubungkan PHP ke MySQL menggunakan mysqli_connect()
$koneksi = mysqli_connect($db_host, $db_user, $db_pass, $db_name);

// Jika koneksi gagal, tampilkan pesan error yang jelas
if (!$koneksi) {
    die("Koneksi ke database MySQL gagal: " . mysqli_connect_error() .
        "<br>Pastikan MySQL di XAMPP sudah Start dan file <b>database.sql</b> sudah di-import.");
}

mysqli_set_charset($koneksi, "utf8mb4");

// ============================================================================
// FUNGSI BANTU SEDERHANA (Mudah dibaca mahasiswa Semester 1)
// ============================================================================

// Cek apakah user sudah login. Jika belum, arahkan ke login.php
function cek_login()
{
    if (!isset($_SESSION['id_user'])) {
        $_SESSION['gagal'] = "Silakan login terlebih dahulu untuk mengakses aplikasi.";
        header("Location: login.php");
        exit;
    }
}

// Cek apakah user login sebagai Petugas/Admin
function cek_admin()
{
    cek_login();
    if ($_SESSION['role'] !== 'admin') {
        $_SESSION['gagal'] = "Akses ditolak! Halaman Data Master hanya untuk Petugas/Admin.";
        header("Location: index.php");
        exit;
    }
}

// Mengamankan teks agar aman saat ditampilkan di HTML
function aman($teks)
{
    return htmlspecialchars((string) $teks, ENT_QUOTES, 'UTF-8');
}

// Validasi sederhana nomor HP / WhatsApp (minimal 9 digit, maksimal 15 digit angka)
function validasi_kontak($kontak)
{
    // Hapus spasi, tanda hubung (-), dan tanda tambah (+)
    $angka = str_replace([' ', '-', '+'], '', trim($kontak));
    if ($angka === '' || !ctype_digit($angka)) {
        return false;
    }
    $panjang = strlen($angka);
    return ($panjang >= 9 && $panjang <= 15);
}

// Mengubah format tanggal YYYY-MM-DD menjadi format Indonesia (misal: 14 Des 2026)
function format_tanggal_indo($tanggal)
{
    if (empty($tanggal) || $tanggal === '0000-00-00') {
        return '-';
    }
    $nama_bulan = [
        1 => 'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
        'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'
    ];
    $pecah = explode('-', substr($tanggal, 0, 10));
    if (count($pecah) !== 3) {
        return $tanggal;
    }
    $tahun = $pecah[0];
    $bulan = (int) $pecah[1];
    $hari  = (int) $pecah[2];
    $teks_bulan = isset($nama_bulan[$bulan]) ? $nama_bulan[$bulan] : '';
    return $hari . ' ' . $teks_bulan . ' ' . $tahun;
}

// Menampilkan badge warna berdasarkan 4 status PRO-13
function badge_status($status)
{
    if ($status === 'Aktif') {
        return '<span class="badge badge-aktif">Aktif</span>';
    } elseif ($status === 'Cocok/Ditemukan') {
        return '<span class="badge badge-cocok">Cocok/Ditemukan</span>';
    } elseif ($status === 'Dikembalikan') {
        return '<span class="badge badge-dikembalikan">Dikembalikan</span>';
    } else {
        return '<span class="badge badge-ditutup">Ditutup</span>';
    }
}

// Menampilkan badge warna untuk tipe laporan (Hilang / Ditemukan)
function badge_tipe($tipe)
{
    if ($tipe === 'Hilang') {
        return '<span class="badge badge-hilang">Hilang</span>';
    }
    return '<span class="badge badge-ditemukan">Ditemukan</span>';
}

// Mengubah nomor HP 08xxx menjadi 628xxx agar bisa dibuka lewat https://wa.me/
function format_nomor_wa($kontak)
{
    $angka = str_replace([' ', '-', '+'], '', trim((string) $kontak));
    if ($angka === '' || !ctype_digit($angka)) {
        return '';
    }
    if (substr($angka, 0, 1) === '0') {
        return '62' . substr($angka, 1);
    }
    return $angka;
}
?>
