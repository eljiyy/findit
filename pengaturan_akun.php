<?php
require_once 'koneksi.php';
cek_login();

$id_user         = (int) $_SESSION['id_user'];
$is_admin        = ($_SESSION['role'] === 'admin');
$nim_lama        = isset($_SESSION['nim']) ? $_SESSION['nim'] : '';
$label_identitas = $is_admin ? 'Kode Admin' : 'NIM Mahasiswa';

$error_profil   = "";
$error_password = "";

$stmt_user = mysqli_prepare(
    $koneksi,
    "SELECT id_user, nama, nim, role, foto_profil, no_hp, prodi
     FROM users
     WHERE id_user = ?
     LIMIT 1"
);
mysqli_stmt_bind_param($stmt_user, "i", $id_user);
mysqli_stmt_execute($stmt_user);
$akun = mysqli_fetch_assoc(mysqli_stmt_get_result($stmt_user));
mysqli_stmt_close($stmt_user);

if (!$akun) {
    $_SESSION['gagal'] = "Data akun tidak ditemukan.";
    header("Location: logout.php");
    exit;
}

$nama             = $akun['nama'];
$nim              = $akun['nim'] ?? '';
$foto_profil_lama = $akun['foto_profil'] ?? '';
$no_hp            = $akun['no_hp'] ?? '';
$prodi            = $akun['prodi'] ?? '';

if ($no_hp === '' && $nim !== '') {
    $stmt_pel_hp = mysqli_prepare($koneksi, "SELECT kontak FROM pelapor WHERE nim = ? LIMIT 1");
    mysqli_stmt_bind_param($stmt_pel_hp, "s", $nim);
    mysqli_stmt_execute($stmt_pel_hp);
    $row_hp = mysqli_fetch_assoc(mysqli_stmt_get_result($stmt_pel_hp));
    mysqli_stmt_close($stmt_pel_hp);
    if ($row_hp && $row_hp['kontak'] !== '' && $row_hp['kontak'] !== '-') {
        $no_hp = $row_hp['kontak'];
    }
}

$stat_total   = 0;
$stat_aktif   = 0;
$stat_selesai = 0;

if ($nim !== '') {
    $stmt_hit = mysqli_prepare(
        $koneksi,
        "SELECT COUNT(*) AS total,
                SUM(CASE WHEN laporan_barang.status = 'Aktif' THEN 1 ELSE 0 END) AS aktif,
                SUM(CASE WHEN laporan_barang.status = 'Dikembalikan' THEN 1 ELSE 0 END) AS selesai
         FROM laporan_barang
         JOIN pelapor ON laporan_barang.id_pelapor = pelapor.id_pelapor
         WHERE pelapor.nim = ?"
    );
    mysqli_stmt_bind_param($stmt_hit, "s", $nim);
    mysqli_stmt_execute($stmt_hit);
    $row_hit      = mysqli_fetch_assoc(mysqli_stmt_get_result($stmt_hit));
    $stat_total   = (int) ($row_hit['total'] ?? 0);
    $stat_aktif   = (int) ($row_hit['aktif'] ?? 0);
    $stat_selesai = (int) ($row_hit['selesai'] ?? 0);
    mysqli_stmt_close($stmt_hit);
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $aksi = isset($_POST['aksi']) ? $_POST['aksi'] : '';

    if ($aksi === 'update_profil') {
        $nama  = isset($_POST['nama']) ? trim($_POST['nama']) : '';
        $nim   = isset($_POST['nim']) ? trim($_POST['nim']) : '';
        $prodi = isset($_POST['prodi']) ? trim($_POST['prodi']) : '';
        $no_hp = isset($_POST['no_hp']) ? trim($_POST['no_hp']) : '';

        if ($nama === '' || $nim === '') {
            $error_profil = "Nama Lengkap dan {$label_identitas} wajib diisi!";
        } elseif ($no_hp !== '' && !validasi_kontak($no_hp)) {
            $error_profil = "Kontak tidak valid! Gunakan nomor HP berawalan 08... atau +62... (10-15 digit) atau alamat email yang benar.";
        } else {
            $stmt_dup = mysqli_prepare($koneksi, "SELECT id_user FROM users WHERE nim = ? AND id_user <> ? LIMIT 1");
            mysqli_stmt_bind_param($stmt_dup, "si", $nim, $id_user);
            mysqli_stmt_execute($stmt_dup);
            $ada_dup = mysqli_num_rows(mysqli_stmt_get_result($stmt_dup)) > 0;
            mysqli_stmt_close($stmt_dup);

            if ($ada_dup) {
                $error_profil = "NIM atau Kode Admin '$nim' sudah digunakan oleh akun lain.";
            } else {
                $avatar_baru = '';
                if (!proses_upload_avatar('foto_profil', $avatar_baru, $error_profil)) {
                    $avatar_baru = '';
                }

                if ($error_profil === '') {
                    $foto_simpan    = ($avatar_baru !== '') ? $avatar_baru : ($foto_profil_lama !== '' ? $foto_profil_lama : null);
                    $prodi_db       = ($prodi !== '') ? $prodi : null;
                    $no_hp_db       = ($no_hp !== '') ? $no_hp : null;
                    $cek_kolom      = mysqli_query($koneksi, "SHOW COLUMNS FROM users LIKE 'username'");
                    $punya_username = ($cek_kolom && mysqli_num_rows($cek_kolom) > 0);

                    if ($punya_username) {
                        $stmt_upd = mysqli_prepare(
                            $koneksi,
                            "UPDATE users SET nama = ?, nim = ?, username = ?, prodi = ?, no_hp = ?, foto_profil = ? WHERE id_user = ?"
                        );
                        mysqli_stmt_bind_param($stmt_upd, "ssssssi", $nama, $nim, $nim, $prodi_db, $no_hp_db, $foto_simpan, $id_user);
                        $berhasil = mysqli_stmt_execute($stmt_upd);
                        mysqli_stmt_close($stmt_upd);
                    } else {
                        $stmt_upd = mysqli_prepare(
                            $koneksi,
                            "UPDATE users SET nama = ?, nim = ?, prodi = ?, no_hp = ?, foto_profil = ? WHERE id_user = ?"
                        );
                        mysqli_stmt_bind_param($stmt_upd, "sssssi", $nama, $nim, $prodi_db, $no_hp_db, $foto_simpan, $id_user);
                        $berhasil = mysqli_stmt_execute($stmt_upd);
                        mysqli_stmt_close($stmt_upd);
                    }

                    if ($berhasil) {
                        if ($avatar_baru !== '' && $foto_profil_lama !== '') {
                            hapus_foto_profil($foto_profil_lama);
                        }

                        if ($nim_lama !== '') {
                            $kontak_sync = ($no_hp !== '') ? $no_hp : '-';
                            $stmt_pel    = mysqli_prepare($koneksi, "UPDATE pelapor SET nama = ?, nim = ?, kontak = ? WHERE nim = ?");
                            mysqli_stmt_bind_param($stmt_pel, "ssss", $nama, $nim, $kontak_sync, $nim_lama);
                            mysqli_stmt_execute($stmt_pel);
                            mysqli_stmt_close($stmt_pel);
                        }

                        $_SESSION['nama']        = $nama;
                        $_SESSION['nim']         = $nim;
                        $_SESSION['foto_profil'] = $foto_simpan ?? '';

                        catat_notifikasi(
                            $koneksi,
                            $id_user,
                            'akun',
                            "Anda memperbarui data profil akun menjadi '{$nama}' beserta informasi kontak utama Anda pada menu Pengaturan Akun.",
                            "pengaturan_akun.php",
                            "Profil Akun Diperbarui"
                        );
                        $_SESSION['sukses'] = "Profil dan biodata akun Anda berhasil diperbarui!";
                        header("Location: pengaturan_akun.php");
                        exit;
                    } else {
                        hapus_foto_profil($avatar_baru);
                        $error_profil = "Gagal memperbarui data profil ke database.";
                    }
                }
            }
        }
    }

    if ($aksi === 'update_password') {
        $password_lama       = isset($_POST['password_lama']) ? $_POST['password_lama'] : '';
        $password_baru       = isset($_POST['password_baru']) ? $_POST['password_baru'] : '';
        $konfirmasi_password = isset($_POST['konfirmasi_password']) ? $_POST['konfirmasi_password'] : '';

        if ($password_lama === '' || $password_baru === '' || $konfirmasi_password === '') {
            $error_password = "Semua kolom password wajib diisi!";
        } elseif (strlen($password_baru) < 6) {
            $error_password = "Password baru minimal harus 6 karakter.";
        } elseif ($password_baru !== $konfirmasi_password) {
            $error_password = "Konfirmasi password baru tidak cocok!";
        } else {
            $stmt_pw = mysqli_prepare($koneksi, "SELECT password FROM users WHERE id_user = ? LIMIT 1");
            mysqli_stmt_bind_param($stmt_pw, "i", $id_user);
            mysqli_stmt_execute($stmt_pw);
            $data_pw = mysqli_fetch_assoc(mysqli_stmt_get_result($stmt_pw));
            mysqli_stmt_close($stmt_pw);

            if (!$data_pw || !password_verify($password_lama, $data_pw['password'])) {
                $error_password = "Password lama yang Anda masukkan salah.";
            } else {
                $hash_baru      = password_hash($password_baru, PASSWORD_DEFAULT);
                $stmt_simpan_pw = mysqli_prepare($koneksi, "UPDATE users SET password = ? WHERE id_user = ?");
                mysqli_stmt_bind_param($stmt_simpan_pw, "si", $hash_baru, $id_user);
                $ok_pw = mysqli_stmt_execute($stmt_simpan_pw);
                mysqli_stmt_close($stmt_simpan_pw);

                if ($ok_pw) {
                    catat_notifikasi(
                        $koneksi,
                        $id_user,
                        'akun',
                        "Kata sandi akun Anda baru saja diubah melalui menu Pengaturan Akun. Jika Anda tidak merasa melakukan perubahan ini, segera atur ulang kata sandi.",
                        "pengaturan_akun.php",
                        "Kata Sandi Akun Diubah"
                    );
                    $_SESSION['sukses'] = "Password akun berhasil diperbarui!";
                    header("Location: pengaturan_akun.php");
                    exit;
                } else {
                    $error_password = "Gagal memperbarui password ke database.";
                }
            }
        }
    }
}

$inisial_besar = $nama !== '' ? strtoupper(substr($nama, 0, 1)) : 'U';
$jalur_avatar  = tampilkan_foto_profil($foto_profil_lama);
$label_peran   = $is_admin ? 'Admin' : 'Mahasiswa';

$judul_halaman = "Pengaturan Profil";
require_once 'includes/header.php';
?>

<section class="<?php echo $kelas_banner; ?>">
    <div>
        <h2>Pengaturan Profil &amp; Password</h2>
        <p class="subjudul">Kelola foto profil, biodata pelapor default, serta kata sandi akun Anda.</p>
    </div>
    <a href="<?php echo $is_admin ? 'dashboard_admin.php' : 'index.php'; ?>" class="btn btn-banner-putih btn-kecil btn-pil">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <line x1="19" y1="12" x2="5" y2="12"></line>
            <polyline points="12 19 5 12 12 5"></polyline>
        </svg>
        Kembali ke Dashboard
    </a>
</section>

<div class="grid-2">
    <section class="kartu mb-0">
        <div class="kartu-header">
            <h3 class="kartu-judul">Profil &amp; Biodata</h3>
            <span class="badge-peran <?php echo $is_admin ? 'badge-peran-admin' : 'badge-peran-mhs'; ?>">
                <?php echo aman($label_peran); ?>
            </span>
        </div>
        <div class="kartu-body">
            <div class="profil-header">
                <div style="display: flex; align-items: center; gap: 16px;">
                    <span id="wadahAvatarProfil" class="avatar-besar">
                        <?php if (!empty($jalur_avatar)): ?>
                            <img src="<?php echo aman($jalur_avatar); ?>" alt="Foto Profil">
                        <?php else: ?>
                            <?php echo aman($inisial_besar); ?>
                        <?php endif; ?>
                    </span>
                    <div>
                        <h3 style="margin-bottom: 2px;"><?php echo aman($nama); ?></h3>
                        <div class="teks-kecil teks-redup">
                            <?php echo aman($label_identitas . ': ' . ($nim !== '' ? $nim : '-')); ?>
                            <?php echo $prodi !== '' ? ' · ' . aman($prodi) : ''; ?>
                        </div>
                        <div class="baris-stat-profil">
                            <span class="profil-stat-pil angka-tabular"><?php echo $stat_total; ?> Laporan</span>
                            <span class="profil-stat-pil angka-tabular"><?php echo $stat_aktif; ?> Aktif</span>
                            <span class="profil-stat-pil angka-tabular"><?php echo $stat_selesai; ?> Dikembalikan</span>
                        </div>
                    </div>
                </div>
            </div>

            <?php if ($error_profil !== ''): ?>
                <div class="alert alert-gagal">
                    <div><?php echo aman($error_profil); ?></div>
                </div>
            <?php endif; ?>

            <form method="POST" action="pengaturan_akun.php" enctype="multipart/form-data" onsubmit="return validasiForm(this)">
                <input type="hidden" name="aksi" value="update_profil">

                <div class="form-grup">
                    <label for="foto_profil" class="form-label">Foto Profil (Avatar)</label>
                    <input
                        type="file"
                        id="foto_profil"
                        name="foto_profil"
                        class="form-input"
                        accept=".jpg,.jpeg,.png,.webp"
                        onchange="pratinjauAvatar(this, 'wadahAvatarProfil')"
                    >
                    <div class="teks-kecil teks-redup mt-2">Format JPG, JPEG, PNG, atau WebP (maks. 2 MB).</div>
                </div>

                <div class="form-baris-2">
                    <div class="form-grup">
                        <label for="nama" class="form-label">Nama Lengkap <span class="wajib">*</span></label>
                        <input type="text" id="nama" name="nama" class="form-input" value="<?php echo aman($nama); ?>" required>
                    </div>

                    <div class="form-grup">
                        <label for="nim" class="form-label"><?php echo aman($label_identitas); ?> <span class="wajib">*</span></label>
                        <input type="text" id="nim" name="nim" class="form-input" value="<?php echo aman($nim); ?>" required>
                    </div>
                </div>

                <div class="form-baris-2">
                    <div class="form-grup">
                        <label for="prodi" class="form-label"><?php echo $is_admin ? 'Bagian / Unit Tugas' : 'Program Studi'; ?></label>
                        <input
                            type="text"
                            id="prodi"
                            name="prodi"
                            class="form-input"
                            placeholder="<?php echo $is_admin ? 'Contoh: Pos Keamanan Kampus' : 'Contoh: D3 Teknik Informatika'; ?>"
                            value="<?php echo aman($prodi); ?>"
                        >
                    </div>

                    <div class="form-grup">
                        <label for="no_hp" class="form-label">No. HP / WhatsApp Utama</label>
                        <input
                            type="text"
                            id="no_hp"
                            name="no_hp"
                            class="form-input"
                            placeholder="Contoh: 081277665544"
                            value="<?php echo aman($no_hp); ?>"
                        >
                    </div>
                </div>

                <button type="submit" class="btn btn-utama mt-2">Simpan Perubahan Profil</button>
            </form>
        </div>
    </section>

    <section class="kartu mb-0">
        <div class="kartu-header">
            <h3 class="kartu-judul">Keamanan &amp; Ubah Password</h3>
        </div>
        <div class="kartu-body">
            <p class="teks-kecil teks-redup mb-3">
                Gunakan minimal 6 karakter kombinasi huruf dan angka untuk menjaga keamanan akun Anda.
            </p>

            <?php if ($error_password !== ''): ?>
                <div class="alert alert-gagal">
                    <div><?php echo aman($error_password); ?></div>
                </div>
            <?php endif; ?>

            <form method="POST" action="pengaturan_akun.php" onsubmit="return validasiForm(this)">
                <input type="hidden" name="aksi" value="update_password">

                <div class="form-grup">
                    <div class="baris-label-lupa">
                        <label for="password_lama" class="form-label">Password Lama <span class="wajib">*</span></label>
                        <a href="lupa_password.php" class="link-lupa">Lupa Password?</a>
                    </div>
                    <div class="wadah-password">
                        <input type="password" id="password_lama" name="password_lama" class="form-input" placeholder="Masukkan password saat ini" required>
                        <button type="button" class="tombol-mata" onclick="togglePassword('password_lama', this)" title="Tampilkan / Sembunyikan">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                                <circle cx="12" cy="12" r="3"></circle>
                            </svg>
                        </button>
                    </div>
                </div>

                <div class="form-grup">
                    <label for="password_baru" class="form-label">Password Baru <span class="wajib">*</span></label>
                    <div class="wadah-password">
                        <input type="password" id="password_baru" name="password_baru" class="form-input" minlength="6" placeholder="Minimal 6 karakter" required>
                        <button type="button" class="tombol-mata" onclick="togglePassword('password_baru', this)" title="Tampilkan / Sembunyikan">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                                <circle cx="12" cy="12" r="3"></circle>
                            </svg>
                        </button>
                    </div>
                </div>

                <div class="form-grup">
                    <label for="konfirmasi_password" class="form-label">Konfirmasi Password Baru <span class="wajib">*</span></label>
                    <div class="wadah-password">
                        <input type="password" id="konfirmasi_password" name="konfirmasi_password" class="form-input" minlength="6" placeholder="Ulangi password baru" required>
                        <button type="button" class="tombol-mata" onclick="togglePassword('konfirmasi_password', this)" title="Tampilkan / Sembunyikan">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                                <circle cx="12" cy="12" r="3"></circle>
                            </svg>
                        </button>
                    </div>
                </div>

                <div class="grup-tombol mt-2" style="gap: 12px;">
                    <button type="submit" class="btn btn-gelap">Perbarui Password</button>
                    <a href="lupa_password.php" class="btn btn-sekunder">Lupa Password?</a>
                </div>
            </form>
        </div>
    </section>
</div>

<?php require_once 'includes/footer.php'; ?>
