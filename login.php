<?php
// ============================================================================
// FILE: login.php
// Fungsi: Halaman login sederhana untuk Petugas/Admin dan Pelapor/Mahasiswa
// ============================================================================

require_once 'koneksi.php';

// Jika sudah login, langsung buka halaman Beranda
if (isset($_SESSION['id_user'])) {
    header("Location: index.php");
    exit;
}

$pesan_error    = "";
$username_input = "";

// Cek apakah form login baru saja dikirim
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    // 1. Ambil dan bersihkan input form
    $username_input = isset($_POST['username']) ? trim($_POST['username']) : '';
    $password_input = isset($_POST['password']) ? $_POST['password'] : '';

    // 2. Validasi: username dan password tidak boleh kosong
    if ($username_input === '' || $password_input === '') {
        $pesan_error = "Username dan Password wajib diisi!";
    } else {
        // 3. Cari user di database berdasarkan username
        $username_aman = mysqli_real_escape_string($koneksi, $username_input);
        $sql   = "SELECT * FROM users WHERE username = '$username_aman' LIMIT 1";
        $hasil = mysqli_query($koneksi, $sql);
        $user  = mysqli_fetch_assoc($hasil);

        // 4. Cocokkan password yang diketik dengan hash di database
        if ($user && (password_verify($password_input, $user['password']) || $password_input === $user['password'])) {
            // Simpan data login ke session
            $_SESSION['id_user']  = $user['id_user'];
            $_SESSION['nama']     = $user['nama'];
            $_SESSION['nim']      = $user['nim'];
            $_SESSION['username'] = $user['username'];
            $_SESSION['role']     = $user['role'];

            $_SESSION['sukses'] = "Selamat datang, " . $user['nama'] . "!";
            header("Location: index.php");
            exit;
        } else {
            $pesan_error = "Username atau Password salah. Silakan periksa kembali.";
        }
    }
}

$judul_halaman = "Login";
require_once 'includes/header.php';
?>

<section class="kotak-auth">
    <div class="kartu">
        <div class="kartu-body">
            <h2 class="teks-tengah">Masuk ke FindIt Kampus</h2>
            <p class="teks-tengah teks-redup teks-kecil mb-3">
                Aplikasi Temuan Barang Hilang di Lingkungan Kampus (PRO-13)
            </p>

            <?php if ($pesan_error !== ''): ?>
                <div class="alert alert-gagal">
                    <div><?php echo aman($pesan_error); ?></div>
                </div>
            <?php endif; ?>

            <form method="POST" action="login.php" onsubmit="return validasiForm(this)">
                <div class="form-grup">
                    <label for="username" class="form-label">Username <span class="wajib">*</span></label>
                    <input
                        type="text"
                        id="username"
                        name="username"
                        class="form-input"
                        placeholder="Masukkan username (admin / mahasiswa)"
                        value="<?php echo aman($username_input); ?>"
                        required
                    >
                </div>

                <div class="form-grup">
                    <label for="password" class="form-label">Password <span class="wajib">*</span></label>
                    <input
                        type="password"
                        id="password"
                        name="password"
                        class="form-input"
                        placeholder="Masukkan password"
                        required
                    >
                </div>

                <button type="submit" class="btn btn-utama btn-penuh mt-2">Masuk Aplikasi</button>
            </form>

            <p class="teks-tengah teks-kecil mt-3 mb-0">
                Mahasiswa belum punya akun? <a href="register.php" class="teks-tebal">Daftar Akun Pelapor</a>
            </p>
        </div>
    </div>

    <div class="kartu">
        <div class="kartu-body">
            <div class="teks-tebal teks-kecil mb-2">Informasi Akun Demo (Siap Pakai):</div>
            <div class="baris-demo">
                <span><strong>Petugas / Admin:</strong></span>
                <span><code>admin</code> / <code>admin123</code></span>
            </div>
            <div class="baris-demo">
                <span><strong>Pelapor / Mahasiswa:</strong></span>
                <span><code>mahasiswa</code> / <code>mhs123</code></span>
            </div>
        </div>
    </div>
</section>

<?php require_once 'includes/footer.php'; ?>
