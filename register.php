<?php
// ============================================================================
// FILE: register.php
// Fungsi: Halaman pendaftaran akun baru untuk Pelapor / Mahasiswa
// ============================================================================

require_once 'koneksi.php';

if (isset($_SESSION['id_user'])) {
    header("Location: index.php");
    exit;
}

$pesan_error = "";
$nama        = "";
$nim         = "";
$kontak      = "";
$username    = "";

// Proses ketika tombol "Daftar Sekarang" ditekan
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    // 1. Ambil input dari form registrasi
    $nama     = isset($_POST['nama']) ? trim($_POST['nama']) : '';
    $nim      = isset($_POST['nim']) ? trim($_POST['nim']) : '';
    $kontak   = isset($_POST['kontak']) ? trim($_POST['kontak']) : '';
    $username = isset($_POST['username']) ? trim($_POST['username']) : '';
    $password = isset($_POST['password']) ? $_POST['password'] : '';

    // 2. Validasi seluruh field wajib & format nomor HP
    if ($nama === '' || $nim === '' || $kontak === '' || $username === '' || $password === '') {
        $pesan_error = "Semua kolom bertanda bintang (*) wajib diisi!";
    } elseif (!validasi_kontak($kontak)) {
        $pesan_error = "Nomor HP / WhatsApp tidak valid! Masukkan 9 s.d. 15 digit angka.";
    } elseif (strlen($password) < 5) {
        $pesan_error = "Password minimal harus 5 karakter.";
    } else {
        // 3. Cek apakah username sudah terdaftar sebelumnya
        $username_aman = mysqli_real_escape_string($koneksi, $username);
        $cek_user      = mysqli_query($koneksi, "SELECT id_user FROM users WHERE username = '$username_aman' LIMIT 1");

        if (mysqli_num_rows($cek_user) > 0) {
            $pesan_error = "Username '$username' sudah digunakan. Silakan pilih username lain.";
        } else {
            // 4. Amankan data & enkripsi password dengan password_hash()
            $nama_aman   = mysqli_real_escape_string($koneksi, $nama);
            $nim_aman    = mysqli_real_escape_string($koneksi, $nim);
            $kontak_aman = mysqli_real_escape_string($koneksi, $kontak);
            $pass_hash   = mysqli_real_escape_string($koneksi, password_hash($password, PASSWORD_DEFAULT));

            // 5. Simpan ke tabel users
            $sql_user = "INSERT INTO users (nama, nim, username, password, role)
                         VALUES ('$nama_aman', '$nim_aman', '$username_aman', '$pass_hash', 'mahasiswa')";
            $simpan   = mysqli_query($koneksi, $sql_user);

            if ($simpan) {
                // 6. Jika NIM belum ada di tabel pelapor, tambahkan otomatis
                $cek_pelapor = mysqli_query($koneksi, "SELECT id_pelapor FROM pelapor WHERE nim = '$nim_aman' LIMIT 1");
                if (mysqli_num_rows($cek_pelapor) === 0) {
                    $sql_pel = "INSERT INTO pelapor (nama, nim, kontak)
                                VALUES ('$nama_aman', '$nim_aman', '$kontak_aman')";
                    mysqli_query($koneksi, $sql_pel);
                }

                $_SESSION['sukses'] = "Registrasi berhasil! Silakan login menggunakan akun Anda.";
                header("Location: login.php");
                exit;
            } else {
                $pesan_error = "Gagal menyimpan akun baru ke database.";
            }
        }
    }
}

$judul_halaman = "Registrasi Mahasiswa";
require_once 'includes/header.php';
?>

<section class="kotak-auth">
    <div class="kartu">
        <div class="kartu-body">
            <h2 class="teks-tengah">Registrasi Pelapor</h2>
            <p class="teks-tengah teks-redup teks-kecil mb-3">
                Buat akun mahasiswa untuk melaporkan barang hilang atau temuan
            </p>

            <?php if ($pesan_error !== ''): ?>
                <div class="alert alert-gagal">
                    <div><?php echo aman($pesan_error); ?></div>
                </div>
            <?php endif; ?>

            <form method="POST" action="register.php" onsubmit="return validasiForm(this)">
                <div class="form-grup">
                    <label for="nama" class="form-label">Nama Lengkap <span class="wajib">*</span></label>
                    <input type="text" id="nama" name="nama" class="form-input" value="<?php echo aman($nama); ?>" placeholder="Contoh: Andi Saputra" required>
                </div>

                <div class="form-grup">
                    <label for="nim" class="form-label">NIM <span class="wajib">*</span></label>
                    <input type="text" id="nim" name="nim" class="form-input" value="<?php echo aman($nim); ?>" placeholder="Contoh: 3312601099" required>
                </div>

                <div class="form-grup">
                    <label for="kontak" class="form-label">No. HP / WhatsApp <span class="wajib">*</span></label>
                    <input type="text" id="kontak" name="kontak" class="form-input" value="<?php echo aman($kontak); ?>" placeholder="Contoh: 081234567890" required>
                </div>

                <div class="form-grup">
                    <label for="username" class="form-label">Username <span class="wajib">*</span></label>
                    <input type="text" id="username" name="username" class="form-input" value="<?php echo aman($username); ?>" placeholder="Buat username unik" required>
                </div>

                <div class="form-grup">
                    <label for="password" class="form-label">Password <span class="wajib">*</span></label>
                    <input type="password" id="password" name="password" class="form-input" placeholder="Minimal 5 karakter" required>
                </div>

                <button type="submit" class="btn btn-utama btn-penuh mt-2">Daftar Sekarang</button>
            </form>

            <p class="teks-tengah teks-kecil mt-3 mb-0">
                Sudah punya akun? <a href="login.php" class="teks-tebal">Kembali ke Login</a>
            </p>
        </div>
    </div>
</section>

<?php require_once 'includes/footer.php'; ?>
