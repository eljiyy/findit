<?php
// ============================================================================
// FILE: logout.php
// Fungsi: Menghapus session login pengguna dan mengarahkan kembali ke login.php
// ============================================================================

require_once 'koneksi.php';

// Bersihkan semua variabel session yang sedang aktif
session_unset();
session_destroy();

// Mulai session baru hanya untuk mengirim pesan sukses logout
session_start();
$_SESSION['sukses'] = "Anda telah berhasil keluar dari aplikasi.";

header("Location: login.php");
exit;
?>
