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

$error  = "";
$nama   = "";
$role   = "mahasiswa";
$nim    = "";
$kontak = "";

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $role                = (isset($_POST['role']) && $_POST['role'] === 'admin') ? 'admin' : 'mahasiswa';
    $nim                 = isset($_POST['nim']) ? trim($_POST['nim']) : '';
    $nama                = isset($_POST['nama']) ? trim($_POST['nama']) : '';
    $kontak              = isset($_POST['kontak']) ? trim($_POST['kontak']) : '';
    $password            = isset($_POST['password']) ? $_POST['password'] : '';
    $konfirmasi_password = isset($_POST['konfirmasi_password']) ? $_POST['konfirmasi_password'] : '';

    if ($nama === '' || $nim === '' || $kontak === '' || $password === '' || $konfirmasi_password === '') {
        $error = "Semua kolom bertanda bintang (*) wajib diisi!";
    } elseif (!validasi_kontak($kontak)) {
        $error = "Kontak tidak valid! Gunakan nomor HP berawalan 08... atau +62... (10-15 digit) atau alamat email yang benar.";
    } elseif (strlen($password) < 6) {
        $error = "Password minimal harus 6 karakter.";
    } elseif ($password !== $konfirmasi_password) {
        $error = "Konfirmasi password tidak cocok!";
    } else {
        $stmt_cek = mysqli_prepare($koneksi, "SELECT id_user FROM users WHERE nim = ? LIMIT 1");
        mysqli_stmt_bind_param($stmt_cek, "s", $nim);
        mysqli_stmt_execute($stmt_cek);
        $sudah_ada = mysqli_num_rows(mysqli_stmt_get_result($stmt_cek)) > 0;
        mysqli_stmt_close($stmt_cek);

        if ($sudah_ada) {
            $error = "NIM atau Kode Admin tersebut sudah terdaftar. Silakan langsung masuk.";
        } else {
            $pass_hash = password_hash($password, PASSWORD_DEFAULT);

            // dukung kolom username jika masih ada di tabel users phpMyAdmin
            $cek_kolom      = mysqli_query($koneksi, "SHOW COLUMNS FROM users LIKE 'username'");
            $punya_username = ($cek_kolom && mysqli_num_rows($cek_kolom) > 0);

            if ($punya_username) {
                $stmt_simpan = mysqli_prepare(
                    $koneksi,
                    "INSERT INTO users (nama, nim, username, password, role, no_hp) VALUES (?, ?, ?, ?, ?, ?)"
                );
                mysqli_stmt_bind_param($stmt_simpan, "ssssss", $nama, $nim, $nim, $pass_hash, $role, $kontak);
                $berhasil = mysqli_stmt_execute($stmt_simpan);
                mysqli_stmt_close($stmt_simpan);
            } else {
                $stmt_simpan = mysqli_prepare(
                    $koneksi,
                    "INSERT INTO users (nama, nim, password, role, no_hp) VALUES (?, ?, ?, ?, ?)"
                );
                mysqli_stmt_bind_param($stmt_simpan, "sssss", $nama, $nim, $pass_hash, $role, $kontak);
                $berhasil = mysqli_stmt_execute($stmt_simpan);
                mysqli_stmt_close($stmt_simpan);
            }

            if ($berhasil) {
                // pastikan identitas & nomor WhatsApp tersimpan di tabel pelapor
                $stmt_pel_cek = mysqli_prepare($koneksi, "SELECT id_pelapor FROM pelapor WHERE nim = ? LIMIT 1");
                mysqli_stmt_bind_param($stmt_pel_cek, "s", $nim);
                mysqli_stmt_execute($stmt_pel_cek);
                $ada_pelapor = mysqli_fetch_assoc(mysqli_stmt_get_result($stmt_pel_cek));
                mysqli_stmt_close($stmt_pel_cek);

                if ($ada_pelapor) {
                    $id_pel_lama  = (int) $ada_pelapor['id_pelapor'];
                    $stmt_pel_upd = mysqli_prepare($koneksi, "UPDATE pelapor SET nama = ?, kontak = ? WHERE id_pelapor = ?");
                    mysqli_stmt_bind_param($stmt_pel_upd, "ssi", $nama, $kontak, $id_pel_lama);
                    mysqli_stmt_execute($stmt_pel_upd);
                    mysqli_stmt_close($stmt_pel_upd);
                } else {
                    $stmt_pel_ins = mysqli_prepare($koneksi, "INSERT INTO pelapor (nama, nim, kontak) VALUES (?, ?, ?)");
                    mysqli_stmt_bind_param($stmt_pel_ins, "sss", $nama, $nim, $kontak);
                    mysqli_stmt_execute($stmt_pel_ins);
                    mysqli_stmt_close($stmt_pel_ins);
                }

                if ($role === 'admin') {
                    $_SESSION['sukses'] = "Registrasi berhasil! Silakan masuk pada tab Admin menggunakan Kode Admin Anda ($nim).";
                    header("Location: login.php?tab=admin");
                } else {
                    $_SESSION['sukses'] = "Registrasi berhasil! Silakan masuk menggunakan NIM Anda ($nim).";
                    header("Location: login.php");
                }
                exit;
            } else {
                $error = "Gagal menyimpan akun baru ke database.";
            }
        }
    }
}

$label_id_awal       = ($role === 'admin') ? 'Kode Admin' : 'NIM Mahasiswa';
$placeholder_id_awal = ($role === 'admin') ? 'Contoh: ADM-001' : 'Contoh: 3312601057';

$judul_halaman = "Registrasi Akun";
require_once 'includes/header.php';
?>

<section class="auth-split">
    <div class="auth-panel-kiri">
        <div>
            <div class="auth-merek-baris">
                <div class="auth-logo-kotak">
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                        <circle cx="8.5" cy="7" r="4"></circle>
                        <line x1="20" y1="8" x2="20" y2="14"></line>
                        <line x1="23" y1="11" x2="17" y2="11"></line>
                    </svg>
                </div>
                <div>
                    <div style="font-weight: 700; font-size: 16px;">FindIt — Politeknik Negeri Batam</div>
                    <div style="font-size: 12px; color: #CBD5E1;">Pendaftaran Pengguna Baru</div>
                </div>
            </div>

            <h2>Portal Temuan Barang Hilang Politeknik Negeri Batam</h2>
            <p class="auth-panel-sub">
                Daftarkan akun Mahasiswa menggunakan NIM atau akun Admin menggunakan Kode Admin resmi kampus.
            </p>

            <ul class="auth-fitur-daftar">
                <li class="auth-fitur-item">
                    <span class="auth-fitur-ikon">
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                            <polyline points="20 6 9 17 4 12"></polyline>
                        </svg>
                    </span>
                    <div>
                        <strong>Satu Identitas NIM / Kode Admin</strong>
                        Masuk langsung menggunakan NIM atau Kode Admin tanpa username tambahan.
                    </div>
                </li>
                <li class="auth-fitur-item">
                    <span class="auth-fitur-ikon">
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
                        </svg>
                    </span>
                    <div>
                        <strong>Pemulihan Akun Via WhatsApp</strong>
                        Nomor HP / WhatsApp terdaftar digunakan untuk verifikasi aman pada fitur Lupa Password.
                    </div>
                </li>
                <li class="auth-fitur-item">
                    <span class="auth-fitur-ikon">
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path>
                        </svg>
                    </span>
                    <div>
                        <strong>Terhubung Otomatis Saat Melapor</strong>
                        Nama, NIM, dan kontak WhatsApp terisi otomatis di form Tambah Laporan.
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
            <h2>Registrasi Akun</h2>
            <p class="subjudul">Lengkapi identitas NIM Mahasiswa atau Kode Admin serta nomor WhatsApp aktif Anda.</p>
        </div>

        <?php if ($error !== ''): ?>
            <div class="alert alert-gagal">
                <div><?php echo aman($error); ?></div>
            </div>
        <?php endif; ?>

        <form method="POST" action="register.php" onsubmit="return validasiForm(this)">
            <div class="form-baris-2">
                <div class="form-grup">
                    <label for="role" class="form-label">Peran Akun <span class="wajib">*</span></label>
                    <select id="role" name="role" class="form-select" onchange="perbaruiLabelRegistrasi()">
                        <option value="mahasiswa" <?php echo $role === 'mahasiswa' ? 'selected' : ''; ?>>Mahasiswa</option>
                        <option value="admin" <?php echo $role === 'admin' ? 'selected' : ''; ?>>Admin</option>
                    </select>
                </div>

                <div class="form-grup">
                    <label for="nim" id="labelNimAtauKode" class="form-label"><span id="teksLabelIdentitas"><?php echo aman($label_id_awal); ?></span> <span class="wajib">*</span></label>
                    <input type="text" id="nim" name="nim" class="form-input" value="<?php echo aman($nim); ?>" placeholder="<?php echo aman($placeholder_id_awal); ?>" required>
                </div>
            </div>

            <div class="form-baris-2">
                <div class="form-grup">
                    <label for="nama" class="form-label">Nama Lengkap <span class="wajib">*</span></label>
                    <input type="text" id="nama" name="nama" class="form-input" value="<?php echo aman($nama); ?>" placeholder="Masukkan nama lengkap" required>
                </div>

                <div class="form-grup">
                    <label for="kontak" class="form-label">No. HP / WhatsApp <span class="wajib">*</span></label>
                    <input type="text" id="kontak" name="kontak" class="form-input" value="<?php echo aman($kontak); ?>" placeholder="081277665544" required>
                </div>
            </div>

            <div class="form-baris-2">
                <div class="form-grup">
                    <label for="password" class="form-label">Password <span class="wajib">*</span></label>
                    <div class="wadah-password">
                        <input type="password" id="password" name="password" class="form-input" minlength="6" placeholder="Minimal 6 karakter" required>
                        <button type="button" class="tombol-mata" onclick="togglePassword('password', this)" title="Tampilkan / Sembunyikan Password">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                                <circle cx="12" cy="12" r="3"></circle>
                            </svg>
                        </button>
                    </div>
                </div>

                <div class="form-grup">
                    <label for="konfirmasi_password" class="form-label">Konfirmasi Password <span class="wajib">*</span></label>
                    <div class="wadah-password">
                        <input type="password" id="konfirmasi_password" name="konfirmasi_password" class="form-input" minlength="6" placeholder="Ulangi password" required>
                        <button type="button" class="tombol-mata" onclick="togglePassword('konfirmasi_password', this)" title="Tampilkan / Sembunyikan Konfirmasi">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                                <circle cx="12" cy="12" r="3"></circle>
                            </svg>
                        </button>
                    </div>
                </div>
            </div>

            <button type="submit" class="btn btn-utama btn-penuh mt-2">Daftar Sekarang</button>
        </form>

        <p class="teks-tengah teks-kecil mt-3 mb-0">
            Sudah punya akun? <a href="login.php" class="teks-tebal">Masuk ke Aplikasi</a>
        </p>
    </div>
</section>

</main>
<script src="assets/js/script.js?v=24"></script>
</body>
</html>
