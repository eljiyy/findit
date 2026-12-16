<?php
require_once 'koneksi.php';

session_unset();
session_destroy();

session_start();
$_SESSION['sukses'] = "Anda telah berhasil keluar dari aplikasi.";

header("Location: login.php");
exit;
?>