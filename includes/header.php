<?php
// ============================================================================
// FILE: includes/header.php
// Fungsi: Bagian atas halaman (HTML5, CSS3 Murni, Navigasi Atas, & Pesan Alert)
// ============================================================================

$halaman_aktif = basename($_SERVER['PHP_SELF']);
$is_admin      = isset($_SESSION['role']) && $_SESSION['role'] === 'admin';
$label_role    = $is_admin ? 'Petugas/Admin' : 'Pelapor/Mahasiswa';
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title><?php echo isset($judul_halaman) ? aman($judul_halaman) . ' — ' : ''; ?>FindIt Kampus (PRO-13)</title>
    <link rel="stylesheet" href="assets/css/style.css">
</head>
<body>

<header class="navbar-atas">
    <div class="container navbar-isi">
        <a href="index.php" class="navbar-merek">
            FindIt Kampus <span>— Temuan Barang Hilang</span>
        </a>

        <?php if (isset($_SESSION['id_user'])): ?>
            <button type="button" class="tombol-menu-hp" onclick="toggleMenu()">Menu</button>

            <nav id="menuUtama" class="navbar-menu">
                <ul class="navbar-daftar">
                    <li>
                        <a href="index.php" class="navbar-link <?php echo $halaman_aktif === 'index.php' ? 'aktif' : ''; ?>">Beranda</a>
                    </li>
                    <li>
                        <a href="laporan.php" class="navbar-link <?php echo in_array($halaman_aktif, ['laporan.php', 'detail_laporan.php', 'edit_laporan.php']) ? 'aktif' : ''; ?>">Daftar Laporan</a>
                    </li>
                    <li>
                        <a href="tambah_laporan.php" class="navbar-link <?php echo $halaman_aktif === 'tambah_laporan.php' ? 'aktif' : ''; ?>">Tambah Laporan</a>
                    </li>

                    <?php if ($is_admin): ?>
                        <li>
                            <a href="kategori.php" class="navbar-link <?php echo $halaman_aktif === 'kategori.php' ? 'aktif' : ''; ?>">Master Kategori</a>
                        </li>
                        <li>
                            <a href="pelapor.php" class="navbar-link <?php echo $halaman_aktif === 'pelapor.php' ? 'aktif' : ''; ?>">Master Pelapor</a>
                        </li>
                    <?php endif; ?>

                    <li>
                        <a href="rekap.php" class="navbar-link <?php echo $halaman_aktif === 'rekap.php' ? 'aktif' : ''; ?>">Rekap Laporan</a>
                    </li>
                </ul>

                <div class="navbar-akun">
                    <div class="navbar-akun-info">
                        <div><strong><?php echo aman($_SESSION['nama']); ?></strong></div>
                        <span class="badge-peran <?php echo $is_admin ? 'badge-peran-admin' : 'badge-peran-mhs'; ?>">
                            <?php echo aman($label_role); ?><?php echo (!empty($_SESSION['nim']) && !$is_admin) ? ' · ' . aman($_SESSION['nim']) : ''; ?>
                        </span>
                    </div>
                    <a
                        href="logout.php"
                        class="btn btn-keluar"
                        onclick="return konfirmasiHapus('Yakin ingin keluar dari akun ini?')"
                    >Keluar</a>
                </div>
            </nav>
        <?php endif; ?>
    </div>
</header>

<main class="container konten-utama">

    <?php if (isset($_SESSION['sukses'])): ?>
        <div class="alert alert-sukses alert-flash">
            <div><strong>Berhasil!</strong> <?php echo aman($_SESSION['sukses']); ?></div>
            <button type="button" class="alert-tutup" onclick="tutupAlert(this)">&times;</button>
        </div>
        <?php unset($_SESSION['sukses']); ?>
    <?php endif; ?>

    <?php if (isset($_SESSION['gagal'])): ?>
        <div class="alert alert-gagal alert-flash">
            <div><strong>Perhatian!</strong> <?php echo aman($_SESSION['gagal']); ?></div>
            <button type="button" class="alert-tutup" onclick="tutupAlert(this)">&times;</button>
        </div>
        <?php unset($_SESSION['gagal']); ?>
    <?php endif; ?>
