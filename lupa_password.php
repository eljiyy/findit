<?php
require_once 'koneksi.php';

if (isset($_GET['ulang'])) {
    unset(
        $_SESSION['reset_user_id'],
        $_SESSION['reset_user_nama'],
        $_SESSION['reset_user_nim'],
        $_SESSION['reset_user_role'],
        $_SESSION['reset_expires']
    );
    header("Location: lupa_password.php");
    exit;
}

$error       = "";
$nim_input   = isset($_SESSION['nim']) ? trim($_SESSION['nim']) : "";
$hp_input    = "";
$tahap_reset = (
    isset($_SESSION['reset_user_id'], $_SESSION['reset_expires']) &&
    time() <= (int) $_SESSION['reset_expires']
) ? 2 : 1;

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $aksi = isset($_POST['aksi']) ? $_POST['aksi'] : '';

    if ($aksi === 'verifikasi') {
        $nim_input = isset($_POST['nim']) ? trim($_POST['nim']) : '';
        $hp_input  = isset($_POST['no_hp']) ? trim($_POST['no_hp']) : '';

        if ($nim_input === '' || $hp_input === '') {
            $error = "NIM Mahasiswa / Kode Admin dan Nomor WhatsApp terdaftar wajib diisi!";
        } else {
            $stmt = mysqli_prepare($koneksi, "SELECT id_user, nama, nim, no_hp, role FROM users WHERE nim = ? LIMIT 1");
            mysqli_stmt_bind_param($stmt, "s", $nim_input);
            mysqli_stmt_execute($stmt);
            $akun = mysqli_fetch_assoc(mysqli_stmt_get_result($stmt));
            mysqli_stmt_close($stmt);

            $hp_tersimpan = $akun ? ($akun['no_hp'] ?? '') : '';
            if ($akun && $hp_tersimpan === '') {
                $stmt_pel = mysqli_prepare($koneksi, "SELECT kontak FROM pelapor WHERE nim = ? LIMIT 1");
                mysqli_stmt_bind_param($stmt_pel, "s", $akun['nim']);
                mysqli_stmt_execute($stmt_pel);
                $row_pel = mysqli_fetch_assoc(mysqli_stmt_get_result($stmt_pel));
                mysqli_stmt_close($stmt_pel);
                if ($row_pel && $row_pel['kontak'] !== '-') {
                    $hp_tersimpan = $row_pel['kontak'];
                }
            }

            $hp_input_bersih     = normalisasi_nomor_hp($hp_input);
            $hp_tersimpan_bersih = normalisasi_nomor_hp($hp_tersimpan);

            if ($akun && $hp_tersimpan_bersih !== '' && $hp_input_bersih === $hp_tersimpan_bersih) {
                $_SESSION['reset_user_id']   = (int) $akun['id_user'];
                $_SESSION['reset_user_nama'] = $akun['nama'];
                $_SESSION['reset_user_nim']  = $akun['nim'];
                $_SESSION['reset_user_role'] = $akun['role'];
                $_SESSION['reset_expires']   = time() + 600;
                $tahap_reset                 = 2;
            } else {
                $error = "NIM / Kode Admin atau Nomor WhatsApp tidak cocok dengan data akun yang terdaftar.";
            }
        }
    }

    if ($aksi === 'simpan_password') {
        if ($tahap_reset !== 2) {
            $error       = "Sesi verifikasi sudah berakhir. Silakan ulangi verifikasi identitas Anda.";
            $tahap_reset = 1;
        } else {
            $password_baru       = isset($_POST['password_baru']) ? $_POST['password_baru'] : '';
            $konfirmasi_password = isset($_POST['konfirmasi_password']) ? $_POST['konfirmasi_password'] : '';

            if ($password_baru === '' || $konfirmasi_password === '') {
                $error = "Password baru dan konfirmasi password wajib diisi!";
            } elseif (strlen($password_baru) < 6) {
                $error = "Password baru minimal harus 6 karakter.";
            } elseif ($password_baru !== $konfirmasi_password) {
                $error = "Konfirmasi password baru tidak cocok!";
            } else {
                $reset_id   = (int) $_SESSION['reset_user_id'];
                $role_reset = $_SESSION['reset_user_role'] ?? 'mahasiswa';
                $hash_baru  = password_hash($password_baru, PASSWORD_DEFAULT);

                $stmt_upd = mysqli_prepare($koneksi, "UPDATE users SET password = ? WHERE id_user = ?");
                mysqli_stmt_bind_param($stmt_upd, "si", $hash_baru, $reset_id);
                $berhasil = mysqli_stmt_execute($stmt_upd);
                mysqli_stmt_close($stmt_upd);

                if ($berhasil) {
                    catat_notifikasi(
                        $koneksi,
                        $reset_id,
                        'akun',
                        "Kata sandi akun Anda berhasil diatur ulang melalui fitur Lupa Password. Gunakan kata sandi baru tersebut untuk login kembali ke aplikasi FindIt.",
                        "pengaturan_akun.php",
                        "Kata Sandi Diatur Ulang"
                    );

                    // bersihkan sesi reset maupun sesi login aktif agar user login ulang dengan password baru
                    session_unset();
                    $_SESSION['sukses'] = "Password berhasil diperbarui! Silakan masuk menggunakan password baru Anda.";
                    header("Location: " . ($role_reset === 'admin' ? "login.php?tab=admin" : "login.php"));
                    exit;
                } else {
                    $error = "Gagal menyimpan password baru ke database.";
                }
            }
        }
    }
}

$judul_halaman = "Lupa Password";
require_once 'includes/header.php';
?>

<section class="auth-split">
    <div class="auth-panel-kiri">
        <div>
            <div class="auth-merek-baris">
                <div class="auth-logo-kotak">
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                        <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
                        <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
                    </svg>
                </div>
                <div>
                    <div style="font-weight: 700; font-size: 16px;">FindIt — Politeknik Negeri Batam</div>
                    <div style="font-size: 12px; color: #CBD5E1;">Pemulihan Kata Sandi</div>
                </div>
            </div>

            <h2>Lupa Kata Sandi Akun?</h2>
            <p class="auth-panel-sub">
                Atur ulang kata sandi akun Mahasiswa atau Admin secara cepat melalui verifikasi NIM / Kode Admin dan Nomor WhatsApp terdaftar.
            </p>

            <ul class="auth-fitur-daftar">
                <li class="auth-fitur-item">
                    <span class="auth-fitur-ikon">1</span>
                    <div>
                        <strong>Verifikasi Identitas Akun</strong>
                        Masukkan NIM / Kode Admin beserta No. HP / WhatsApp yang tersimpan pada akun.
                    </div>
                </li>
                <li class="auth-fitur-item">
                    <span class="auth-fitur-ikon">2</span>
                    <div>
                        <strong>Buat Password Baru</strong>
                        Tetapkan kata sandi baru minimal 6 karakter dan langsung masuk kembali ke aplikasi.
                    </div>
                </li>
            </ul>
        </div>

        <div class="auth-kaki-kiri">
            FindIt Politeknik Negeri Batam &middot; Dibuat oleh Yusuf Fauzi &amp; Fitra Luqmanul Safa
        </div>
    </div>

    <div class="auth-panel-kanan">
        <?php if ($tahap_reset === 1): ?>
            <div class="mb-3">
                <h2>Verifikasi Identitas Akun</h2>
                <p class="subjudul">Langkah 1 dari 2 · Cocokkan NIM / Kode Admin dan Nomor WhatsApp terdaftar.</p>
            </div>

            <?php if ($error !== ''): ?>
                <div class="alert alert-gagal">
                    <div><?php echo aman($error); ?></div>
                </div>
            <?php endif; ?>

            <form method="POST" action="lupa_password.php" onsubmit="return validasiForm(this)">
                <input type="hidden" name="aksi" value="verifikasi">

                <div class="form-grup">
                    <label for="nim" class="form-label">NIM Mahasiswa / Kode Admin <span class="wajib">*</span></label>
                    <input
                        type="text"
                        id="nim"
                        name="nim"
                        class="form-input"
                        placeholder="Misal: 3312601057 atau ADM-001"
                        value="<?php echo aman($nim_input); ?>"
                        required
                    >
                </div>

                <div class="form-grup">
                    <label for="no_hp" class="form-label">No. HP / WhatsApp Terdaftar <span class="wajib">*</span></label>
                    <input
                        type="text"
                        id="no_hp"
                        name="no_hp"
                        class="form-input"
                        placeholder="Misal: 081277665544"
                        value="<?php echo aman($hp_input); ?>"
                        required
                    >
                </div>

                <button type="submit" class="btn btn-utama btn-penuh mt-2">Verifikasi Identitas</button>
            </form>
        <?php else: ?>
            <div class="mb-3">
                <h2>Buat Password Baru</h2>
                <p class="subjudul">
                    Langkah 2 dari 2 · Akun terverifikasi:
                    <strong><?php echo aman($_SESSION['reset_user_nama'] ?? ''); ?></strong>
                    (<?php echo aman($_SESSION['reset_user_nim'] ?? ''); ?>).
                </p>
            </div>

            <?php if ($error !== ''): ?>
                <div class="alert alert-gagal">
                    <div><?php echo aman($error); ?></div>
                </div>
            <?php endif; ?>

            <form method="POST" action="lupa_password.php" onsubmit="return validasiForm(this)">
                <input type="hidden" name="aksi" value="simpan_password">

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

                <div class="grup-tombol mt-2">
                    <button type="submit" class="btn btn-utama" style="flex: 1;">Simpan Password Baru</button>
                    <a href="lupa_password.php?ulang=1" class="btn btn-sekunder">Ulangi</a>
                </div>
            </form>
        <?php endif; ?>

        <p class="teks-tengah teks-kecil mt-3 mb-0">
            <?php if (isset($_SESSION['id_user'])): ?>
                Ingin kembali ke profil? <a href="pengaturan_akun.php" class="teks-tebal">Kembali ke Pengaturan Akun</a>
            <?php else: ?>
                Ingat password Anda? <a href="login.php" class="teks-tebal">Kembali ke Login</a>
            <?php endif; ?>
        </p>
    </div>
</section>

</main>
<script src="assets/js/script.js?v=24"></script>
</body>
</html>
