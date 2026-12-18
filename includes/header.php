<?php
$halaman_aktif = basename($_SERVER['PHP_SELF']);
$is_auth_page  = in_array($halaman_aktif, ['login.php', 'register.php', 'lupa_password.php']);
$is_admin      = isset($_SESSION['role']) && $_SESSION['role'] === 'admin';
$label_role    = $is_admin ? 'Petugas/Admin' : 'Mahasiswa';

$nama_user         = isset($_SESSION['nama']) ? trim($_SESSION['nama']) : 'User';
$nim_header        = isset($_SESSION['nim']) ? trim($_SESSION['nim']) : '';
$foto_profil_path  = null;
$inisial_user      = $nama_user !== '' ? strtoupper(substr($nama_user, 0, 1)) : 'U';
$is_milik_saya     = ($halaman_aktif === 'laporan.php' && isset($_GET['milik']) && $_GET['milik'] === 'saya');
$label_id_header   = $is_admin ? 'Kode Admin' : 'NIM';

// pakai bg-polibatam-2.jpg untuk banner halaman dalam jika sudah tersedia
$kelas_banner = file_exists('assets/img/bg-polibatam-2.jpg') ? 'banner-halaman punya-foto-2' : 'banner-halaman';

$jumlah_belum_dibaca = 0;
$daftar_notifikasi   = [];

if (!$is_auth_page && isset($_SESSION['id_user']) && isset($koneksi)) {
    $id_user_login = (int) $_SESSION['id_user'];

    $stmt_av = @mysqli_prepare($koneksi, "SELECT foto_profil FROM users WHERE id_user = ? LIMIT 1");
    if ($stmt_av) {
        mysqli_stmt_bind_param($stmt_av, "i", $id_user_login);
        @mysqli_stmt_execute($stmt_av);
        $row_av = mysqli_fetch_assoc(mysqli_stmt_get_result($stmt_av));
        mysqli_stmt_close($stmt_av);
        if ($row_av && !empty($row_av['foto_profil'])) {
            $_SESSION['foto_profil'] = $row_av['foto_profil'];
            $foto_profil_path        = tampilkan_foto_profil($row_av['foto_profil']);
        }
    }

    // ambil notifikasi pribadi milik user yang login saja
    $stmt_jml = @mysqli_prepare($koneksi, "SELECT COUNT(*) AS total FROM notifikasi WHERE id_user = ? AND sudah_dibaca = 0");
    if ($stmt_jml) {
        mysqli_stmt_bind_param($stmt_jml, "i", $id_user_login);
        @mysqli_stmt_execute($stmt_jml);
        $row_jml = mysqli_fetch_assoc(mysqli_stmt_get_result($stmt_jml));
        $jumlah_belum_dibaca = $row_jml ? (int) $row_jml['total'] : 0;
        mysqli_stmt_close($stmt_jml);
    }

    $stmt_notif = @mysqli_prepare(
        $koneksi,
        "SELECT id_notifikasi, jenis, pesan, tautan, sudah_dibaca, waktu
         FROM notifikasi
         WHERE id_user = ?
         ORDER BY waktu DESC, id_notifikasi DESC
         LIMIT 12"
    );
    if ($stmt_notif) {
        mysqli_stmt_bind_param($stmt_notif, "i", $id_user_login);
        @mysqli_stmt_execute($stmt_notif);
        $res_notif = mysqli_stmt_get_result($stmt_notif);
        while ($n = mysqli_fetch_assoc($res_notif)) {
            $daftar_notifikasi[] = $n;
        }
        mysqli_stmt_close($stmt_notif);
    }
}
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title><?php echo isset($judul_halaman) ? aman($judul_halaman) . ' — ' : ''; ?>FindIt — Politeknik Negeri Batam</title>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="assets/css/style.css?v=21">
</head>
<body class="<?php echo $is_auth_page ? 'halaman-auth' : 'halaman-dalam'; ?>">

<?php if (isset($_SESSION['id_user']) && !$is_auth_page): ?>
    <header id="navbarAtas" class="navbar-atas">
        <div class="container navbar-isi">
            <a href="<?php echo $is_admin ? 'dashboard_admin.php' : 'index.php'; ?>" class="navbar-merek">
                <span class="merek-ikon">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                        <circle cx="11" cy="11" r="7"></circle>
                        <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                    </svg>
                </span>
                <span>
                    FindIt
                    <span class="merek-sub">Politeknik Negeri Batam</span>
                </span>
            </a>

            <button type="button" class="tombol-menu-hp" onclick="toggleMenu()">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <line x1="3" y1="6" x2="21" y2="6"></line>
                    <line x1="3" y1="12" x2="21" y2="12"></line>
                    <line x1="3" y1="18" x2="21" y2="18"></line>
                </svg>
                Menu
            </button>

            <nav id="menuUtama" class="navbar-menu">
                <ul class="navbar-daftar">
                    <?php if ($is_admin): ?>
                        <li>
                            <a href="dashboard_admin.php" class="navbar-link <?php echo $halaman_aktif === 'dashboard_admin.php' ? 'aktif' : ''; ?>">Dashboard</a>
                        </li>
                        <li>
                            <a href="laporan.php" class="navbar-link <?php echo in_array($halaman_aktif, ['laporan.php', 'detail_laporan.php', 'edit_laporan.php']) ? 'aktif' : ''; ?>">Kelola Laporan</a>
                        </li>
                        <li>
                            <a href="tambah_laporan.php" class="navbar-link <?php echo $halaman_aktif === 'tambah_laporan.php' ? 'aktif' : ''; ?>">Tambah Laporan</a>
                        </li>
                        <li class="nav-dropdown">
                            <button
                                type="button"
                                class="navbar-link nav-dropdown-btn <?php echo in_array($halaman_aktif, ['kategori.php', 'pelapor.php']) ? 'aktif' : ''; ?>"
                                onclick="toggleDropdownMaster(event)"
                            >
                                Data Master
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                                    <polyline points="6 9 12 15 18 9"></polyline>
                                </svg>
                            </button>
                            <div class="nav-dropdown-isi" id="dropdownMaster">
                                <a href="kategori.php" class="nav-dropdown-item <?php echo $halaman_aktif === 'kategori.php' ? 'aktif' : ''; ?>">Kategori Barang</a>
                                <a href="pelapor.php" class="nav-dropdown-item <?php echo $halaman_aktif === 'pelapor.php' ? 'aktif' : ''; ?>">Data Pelapor</a>
                            </div>
                        </li>
                        <li>
                            <a href="rekap.php" class="navbar-link <?php echo $halaman_aktif === 'rekap.php' ? 'aktif' : ''; ?>">Rekap</a>
                        </li>
                    <?php else: ?>
                        <li>
                            <a href="index.php" class="navbar-link <?php echo $halaman_aktif === 'index.php' ? 'aktif' : ''; ?>">Beranda</a>
                        </li>
                        <li>
                            <a href="laporan.php" class="navbar-link <?php echo (in_array($halaman_aktif, ['laporan.php', 'detail_laporan.php', 'edit_laporan.php']) && !$is_milik_saya) ? 'aktif' : ''; ?>">Daftar Laporan</a>
                        </li>
                        <li>
                            <a href="tambah_laporan.php" class="navbar-link <?php echo $halaman_aktif === 'tambah_laporan.php' ? 'aktif' : ''; ?>">Tambah Laporan</a>
                        </li>
                        <li>
                            <a href="laporan.php?milik=saya" class="navbar-link <?php echo $is_milik_saya ? 'aktif' : ''; ?>">Laporan Saya</a>
                        </li>
                    <?php endif; ?>
                </ul>

                <div class="navbar-akun">
                    <div class="notif-wrap" id="kotakNotifikasi">
                        <button type="button" class="notif-tombol" onclick="toggleNotifikasi(event)" title="Riwayat Aktivitas Saya">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path>
                                <path d="M13.73 21a2 2 0 0 1-3.46 0"></path>
                            </svg>
                            <?php if ($jumlah_belum_dibaca > 0): ?>
                                <span class="notif-badge" id="notifBadge"><?php echo $jumlah_belum_dibaca > 99 ? '99+' : (int) $jumlah_belum_dibaca; ?></span>
                            <?php endif; ?>
                        </button>

                        <div class="notif-panel" id="panelNotifikasi">
                            <div class="notif-panel-header">
                                <span class="teks-tebal">Aktivitas Saya</span>
                                <?php if ($jumlah_belum_dibaca > 0): ?>
                                    <a href="baca_notifikasi.php?semua=1" class="notif-tandai-semua" onclick="return tandaiSemuaNotif(event, this)">Tandai semua dibaca</a>
                                <?php endif; ?>
                            </div>

                            <div class="notif-daftar">
                                <?php if (count($daftar_notifikasi) === 0): ?>
                                    <div class="notif-kosong">Belum ada aktivitas terbaru.</div>
                                <?php else: ?>
                                    <?php foreach ($daftar_notifikasi as $notif): ?>
                                        <?php
                                        $jenis      = $notif['jenis'];
                                        $kelas_ikon = 'notif-ikon-akun';
                                        $svg_ikon   = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"></circle><path d="M6 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2"></path></svg>';

                                        if ($jenis === 'tambah') {
                                            $kelas_ikon = 'notif-ikon-tambah';
                                            $svg_ikon   = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>';
                                        } elseif ($jenis === 'edit') {
                                            $kelas_ikon = 'notif-ikon-edit';
                                            $svg_ikon   = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>';
                                        } elseif ($jenis === 'hapus') {
                                            $kelas_ikon = 'notif-ikon-hapus';
                                            $svg_ikon   = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path></svg>';
                                        } elseif ($jenis === 'status' || $jenis === 'valid') {
                                            $kelas_ikon = 'notif-ikon-status';
                                            $svg_ikon   = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>';
                                        } elseif ($jenis === 'tidak_valid') {
                                            $kelas_ikon = 'notif-ikon-hapus';
                                            $svg_ikon   = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>';
                                        }
                                        ?>
                                        <a href="baca_notifikasi.php?id=<?php echo (int) $notif['id_notifikasi']; ?>" class="notif-item <?php echo ((int) $notif['sudah_dibaca'] === 0) ? 'belum-dibaca' : ''; ?>">
                                            <span class="notif-ikon <?php echo $kelas_ikon; ?>"><?php echo $svg_ikon; ?></span>
                                            <div class="notif-isi">
                                                <div class="notif-pesan"><?php echo aman($notif['pesan']); ?></div>
                                                <div class="notif-waktu"><?php echo aman(waktu_relatif($notif['waktu'])); ?></div>
                                            </div>
                                            <?php if ((int) $notif['sudah_dibaca'] === 0): ?>
                                                <span class="notif-titik"></span>
                                            <?php endif; ?>
                                        </a>
                                    <?php endforeach; ?>
                                <?php endif; ?>
                            </div>
                        </div>
                    </div>

                    <a href="pengaturan_akun.php" class="akun-kartu-kecil <?php echo $halaman_aktif === 'pengaturan_akun.php' ? 'aktif' : ''; ?>" title="Pengaturan Akun (<?php echo aman($label_id_header . ': ' . $nim_header); ?>)">
                        <?php if (!empty($foto_profil_path)): ?>
                            <img src="<?php echo aman($foto_profil_path); ?>" alt="Foto Profil" class="avatar-foto">
                        <?php else: ?>
                            <span class="avatar-inisial"><?php echo aman($inisial_user); ?></span>
                        <?php endif; ?>
                        <div class="navbar-akun-info">
                            <span class="akun-nama"><?php echo aman($nama_user); ?></span>
                            <span class="badge-peran <?php echo $is_admin ? 'badge-peran-admin' : 'badge-peran-mhs'; ?>">
                                <?php echo $is_admin ? 'Kode: ' . aman($nim_header !== '' ? $nim_header : '-') : 'NIM: ' . aman($nim_header !== '' ? $nim_header : '-'); ?>
                            </span>
                        </div>
                    </a>
                    <a
                        href="logout.php"
                        class="btn btn-keluar"
                        onclick="return konfirmasiHapus(this, 'Yakin ingin keluar dari akun ini?')"
                    >Keluar</a>
                </div>
            </nav>
        </div>
    </header>
<?php endif; ?>

<main class="container konten-utama <?php echo $is_auth_page ? 'konten-auth' : ''; ?>">

    <?php if (isset($_SESSION['sukses']) || isset($_SESSION['gagal'])): ?>
        <div class="<?php echo $is_auth_page ? 'auth-alert-bungkus' : ''; ?>">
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
        </div>
    <?php endif; ?>