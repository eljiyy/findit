<?php
require_once 'koneksi.php';

if (isset($_SESSION['id_user'])) {
    if (isset($_SESSION['role']) && $_SESSION['role'] === 'admin') {
        header("Location: dashboard_admin.php");
    } else {
        header("Location: index.php");
    }
    exit;
}

$tab_aktif        = (isset($_GET['tab']) && $_GET['tab'] === 'admin') ? 'admin' : 'mahasiswa';
$error            = "";
$nim_input        = "";
$kode_admin_input = "";

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $tab_aktif      = (isset($_POST['tab_login']) && $_POST['tab_login'] === 'admin') ? 'admin' : 'mahasiswa';
    $password_input = isset($_POST['password']) ? $_POST['password'] : '';

    if ($tab_aktif === 'admin') {
        $kode_admin_input = isset($_POST['kode_admin']) ? trim($_POST['kode_admin']) : '';

        if ($kode_admin_input === '' || $password_input === '') {
            $error = "Kode Admin dan Password wajib diisi!";
        } else {
            $stmt = mysqli_prepare($koneksi, "SELECT id_user, nama, nim, password, role, foto_profil FROM users WHERE nim = ? LIMIT 1");
            mysqli_stmt_bind_param($stmt, "s", $kode_admin_input);
            mysqli_stmt_execute($stmt);
            $user = mysqli_fetch_assoc(mysqli_stmt_get_result($stmt));
            mysqli_stmt_close($stmt);

            if ($user && password_verify($password_input, $user['password'])) {
                if ($user['role'] === 'mahasiswa') {
                    $error = "Akun tersebut terdaftar sebagai Mahasiswa. Silakan pindah ke tab Mahasiswa.";
                } else {
                    $_SESSION['id_user']     = $user['id_user'];
                    $_SESSION['nama']        = $user['nama'];
                    $_SESSION['nim']         = $user['nim'];
                    $_SESSION['role']        = 'admin';
                    $_SESSION['foto_profil'] = $user['foto_profil'] ?? '';

                    $_SESSION['sukses'] = "Selamat datang, Admin " . $user['nama'] . "!";
                    header("Location: dashboard_admin.php");
                    exit;
                }
            } else {
                $error = "Kode Admin atau Password Admin salah. Silakan periksa kembali.";
            }
        }
    } else {
        $nim_input = isset($_POST['nim']) ? trim($_POST['nim']) : '';

        if ($nim_input === '' || $password_input === '') {
            $error = "NIM Mahasiswa dan Password wajib diisi!";
        } else {
            $stmt = mysqli_prepare($koneksi, "SELECT id_user, nama, nim, password, role, foto_profil FROM users WHERE nim = ? LIMIT 1");
            mysqli_stmt_bind_param($stmt, "s", $nim_input);
            mysqli_stmt_execute($stmt);
            $user = mysqli_fetch_assoc(mysqli_stmt_get_result($stmt));
            mysqli_stmt_close($stmt);

            if ($user && password_verify($password_input, $user['password'])) {
                if ($user['role'] === 'admin') {
                    $error = "NIM/Kode tersebut terdaftar sebagai Admin. Silakan pindah ke tab Admin.";
                } else {
                    $_SESSION['id_user']     = $user['id_user'];
                    $_SESSION['nama']        = $user['nama'];
                    $_SESSION['nim']         = $user['nim'];
                    $_SESSION['role']        = 'mahasiswa';
                    $_SESSION['foto_profil'] = $user['foto_profil'] ?? '';

                    $_SESSION['sukses'] = "Selamat datang, " . $user['nama'] . "!";
                    header("Location: index.php");
                    exit;
                }
            } else {
                $error = "NIM atau Password salah. Silakan periksa kembali.";
            }
        }
    }
}

$judul_halaman = "Login";
require_once 'includes/header.php';
?>

<section class="auth-split">
    <div class="auth-panel-kiri">
        <div>
            <div class="auth-merek-baris">
                <div class="auth-logo-kotak">
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                        <circle cx="11" cy="11" r="7"></circle>
                        <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                    </svg>
                </div>
                <div>
                    <div style="font-weight: 700; font-size: 16px;">FindIt — Politeknik Negeri Batam</div>
                    <div style="font-size: 12px; color: #CBD5E1;">Sistem Informasi Barang Hilang</div>
                </div>
            </div>

            <h2>Portal Temuan Barang Hilang Politeknik Negeri Batam</h2>
            <p class="auth-panel-sub">
                Sistem pelaporan kehilangan dan temuan barang terpusat bagi mahasiswa serta Petugas Pos Keamanan kampus.
            </p>

            <ul class="auth-fitur-daftar">
                <li class="auth-fitur-item">
                    <span class="auth-fitur-ikon">
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                            <polyline points="20 6 9 17 4 12"></polyline>
                        </svg>
                    </span>
                    <div>
                        <strong>Pelaporan Cepat &amp; Jelas</strong>
                        Catat foto barang, ciri khas, lokasi gedung, dan kontak WhatsApp aktif dalam satu formulir.
                    </div>
                </li>
                <li class="auth-fitur-item">
                    <span class="auth-fitur-ikon">
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                            <circle cx="11" cy="11" r="8"></circle>
                            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                        </svg>
                    </span>
                    <div>
                        <strong>Pencarian Pintar Multi-Kolom</strong>
                        Ketik nama barang, kategori, lokasi, atau nama pelapor untuk melihat kecocokan langsung.
                    </div>
                </li>
                <li class="auth-fitur-item">
                    <span class="auth-fitur-ikon">
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
                        </svg>
                    </span>
                    <div>
                        <strong>Masuk Menggunakan NIM atau Kode Admin</strong>
                        Mahasiswa masuk memakai NIM resmi, sedangkan Petugas masuk memakai Kode Admin.
                    </div>
                </li>
            </ul>
        </div>

        <div class="auth-kaki-kiri">
            FindIt Politeknik Negeri Batam &middot; Dibuat oleh Yusuf Fauzi &amp; Fitra Luqmanul Safa
        </div>
    </div>

    <div class="auth-panel-kanan">
        <div class="mb-3">
            <h2>Masuk ke Aplikasi</h2>
            <p class="subjudul">Pilih peran akun Anda lalu masukkan identitas dan kata sandi.</p>
        </div>

        <div class="auth-tabs" role="tablist">
            <button
                type="button"
                id="tabBtnMahasiswa"
                class="auth-tab-btn <?php echo $tab_aktif === 'mahasiswa' ? 'aktif' : ''; ?>"
                onclick="pilihTabLogin('mahasiswa')"
            >
                Mahasiswa
            </button>
            <button
                type="button"
                id="tabBtnAdmin"
                class="auth-tab-btn <?php echo $tab_aktif === 'admin' ? 'aktif' : ''; ?>"
                onclick="pilihTabLogin('admin')"
            >
                Admin
            </button>
        </div>

        <?php if ($error !== ''): ?>
            <div class="alert alert-gagal">
                <div><?php echo aman($error); ?></div>
            </div>
        <?php endif; ?>

        <form method="POST" action="login.php" onsubmit="return validasiForm(this)">
            <input type="hidden" id="tab_login" name="tab_login" value="<?php echo aman($tab_aktif); ?>">

            <div id="grupNim" class="form-grup" style="<?php echo $tab_aktif === 'admin' ? 'display: none;' : ''; ?>">
                <label for="nim" class="form-label">NIM Mahasiswa <span class="wajib">*</span></label>
                <input
                    type="text"
                    id="nim"
                    name="nim"
                    class="form-input"
                    placeholder="Masukkan NIM, misal: 3312601057"
                    value="<?php echo aman($nim_input); ?>"
                    <?php echo $tab_aktif === 'mahasiswa' ? 'required' : 'disabled'; ?>
                >
            </div>

            <div id="grupKodeAdmin" class="form-grup" style="<?php echo $tab_aktif === 'admin' ? '' : 'display: none;'; ?>">
                <label for="kode_admin" class="form-label">Kode Admin <span class="wajib">*</span></label>
                <input
                    type="text"
                    id="kode_admin"
                    name="kode_admin"
                    class="form-input"
                    placeholder="Masukkan Kode Admin, misal: ADM-001"
                    value="<?php echo aman($kode_admin_input); ?>"
                    <?php echo $tab_aktif === 'admin' ? 'required' : 'disabled'; ?>
                >
            </div>

            <div class="form-grup">
                <div class="baris-label-lupa">
                    <label for="password" class="form-label">Password <span class="wajib">*</span></label>
                    <a href="lupa_password.php" class="link-lupa">Lupa Password?</a>
                </div>
                <div class="wadah-password">
                    <input
                        type="password"
                        id="password"
                        name="password"
                        class="form-input"
                        placeholder="Masukkan kata sandi"
                        required
                    >
                    <button type="button" class="tombol-mata" onclick="togglePassword('password', this)" title="Tampilkan / Sembunyikan Password">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                            <circle cx="12" cy="12" r="3"></circle>
                        </svg>
                    </button>
                </div>
            </div>

            <button type="submit" id="btnSubmitLogin" class="btn btn-utama btn-penuh mt-2">
                <?php echo $tab_aktif === 'admin' ? 'Masuk ke Dashboard Admin' : 'Masuk sebagai Mahasiswa'; ?>
            </button>
        </form>

        <p class="teks-tengah teks-kecil mt-3 mb-0">
            Belum memiliki akun? <a href="register.php" class="teks-tebal">Daftar Akun Baru</a>
        </p>
    </div>
</section>

</main>
<script src="assets/js/script.js?v=20"></script>
</body>
</html>
