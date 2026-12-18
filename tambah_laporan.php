<?php
require_once 'koneksi.php';
cek_login();

$is_admin          = ($_SESSION['role'] === 'admin');
$daftar_status     = ['Aktif', 'Cocok/Ditemukan', 'Dikembalikan', 'Ditutup'];
$daftar_verifikasi = ['Menunggu', 'Valid', 'Tidak Valid'];

$tipe              = "Hilang";
$nama_barang       = "";
$id_kategori       = 0;
$tanggal           = date('Y-m-d');
$lokasi            = "";
$ciri              = "";
$status            = "Aktif";
$status_verifikasi = $is_admin ? 'Valid' : 'Menunggu';
$catatan_admin     = "";
$id_target_mhs     = 0;
$nama_pelapor      = (!$is_admin && isset($_SESSION['nama'])) ? $_SESSION['nama'] : '';
$nim               = (!$is_admin && isset($_SESSION['nim'])) ? $_SESSION['nim'] : '';
$kontak            = "";
$error             = "";

$id_user_login = (int) $_SESSION['id_user'];
$stmt_akun     = mysqli_prepare($koneksi, "SELECT nama, nim, no_hp FROM users WHERE id_user = ? LIMIT 1");
mysqli_stmt_bind_param($stmt_akun, "i", $id_user_login);
mysqli_stmt_execute($stmt_akun);
$row_akun = mysqli_fetch_assoc(mysqli_stmt_get_result($stmt_akun));
mysqli_stmt_close($stmt_akun);

if ($row_akun) {
    $nama_pelapor = $row_akun['nama'] ?? $nama_pelapor;
    $nim          = ($row_akun['nim'] ?? '') !== '' ? $row_akun['nim'] : $nim;
    $kontak       = ($row_akun['no_hp'] ?? '') !== '' ? $row_akun['no_hp'] : '';
}

if ($kontak === '' && $nim !== '') {
    $stmt_p = mysqli_prepare($koneksi, "SELECT nama, kontak FROM pelapor WHERE nim = ? LIMIT 1");
    mysqli_stmt_bind_param($stmt_p, "s", $nim);
    mysqli_stmt_execute($stmt_p);
    $row_p = mysqli_fetch_assoc(mysqli_stmt_get_result($stmt_p));
    mysqli_stmt_close($stmt_p);

    if ($row_p) {
        if ($nama_pelapor === '') {
            $nama_pelapor = $row_p['nama'];
        }
        $kontak = ($row_p['kontak'] !== '-') ? $row_p['kontak'] : '';
    }
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $tipe         = isset($_POST['tipe']) ? trim($_POST['tipe']) : '';
    $nama_barang  = isset($_POST['nama_barang']) ? trim($_POST['nama_barang']) : '';
    $id_kategori  = isset($_POST['id_kategori']) ? (int) $_POST['id_kategori'] : 0;
    $tanggal      = isset($_POST['tanggal']) ? trim($_POST['tanggal']) : '';
    $lokasi       = isset($_POST['lokasi']) ? trim($_POST['lokasi']) : '';
    $ciri              = isset($_POST['ciri']) ? trim($_POST['ciri']) : '';
    $status            = ($is_admin && isset($_POST['status'])) ? trim($_POST['status']) : 'Aktif';
    $status_verifikasi = ($is_admin && isset($_POST['status_verifikasi'])) ? trim($_POST['status_verifikasi']) : 'Menunggu';
    $catatan_admin     = ($is_admin && isset($_POST['catatan_admin'])) ? trim($_POST['catatan_admin']) : '';
    $id_target_mhs     = ($is_admin && isset($_POST['id_user_notif'])) ? (int) $_POST['id_user_notif'] : 0;
    $nama_pelapor      = isset($_POST['nama_pelapor']) ? trim($_POST['nama_pelapor']) : '';
    $nim               = (!$is_admin && !empty($_SESSION['nim'])) ? $_SESSION['nim'] : (isset($_POST['nim']) ? trim($_POST['nim']) : '');
    $kontak            = isset($_POST['kontak']) ? trim($_POST['kontak']) : '';

    $kat_valid = false;
    if ($id_kategori > 0) {
        $stmt_kat = mysqli_prepare($koneksi, "SELECT id_kategori FROM kategori_barang WHERE id_kategori = ? LIMIT 1");
        mysqli_stmt_bind_param($stmt_kat, "i", $id_kategori);
        mysqli_stmt_execute($stmt_kat);
        $kat_valid = mysqli_num_rows(mysqli_stmt_get_result($stmt_kat)) > 0;
        mysqli_stmt_close($stmt_kat);
    }

    if ($tipe !== 'Hilang' && $tipe !== 'Ditemukan') {
        $error = "Kolom Tipe Laporan wajib dipilih!";
    } elseif ($nama_barang === '') {
        $error = "Kolom Nama Barang wajib diisi!";
    } elseif (!$kat_valid) {
        $error = "Kolom Kategori Barang wajib dipilih!";
    } elseif ($tanggal === '') {
        $error = "Kolom Tanggal Kejadian wajib diisi!";
    } elseif (($err_tgl = validasi_tanggal_kejadian($tanggal)) !== '') {
        $error = $err_tgl;
    } elseif ($lokasi === '') {
        $error = "Kolom Lokasi di Kampus wajib diisi!";
    } elseif ($ciri === '') {
        $error = "Kolom Ciri-Ciri / Keterangan Detail wajib diisi!";
    } elseif ($nama_pelapor === '') {
        $error = "Kolom Nama Pelapor wajib diisi!";
    } elseif ($nim === '') {
        $error = "Kolom NIM / Identitas Pelapor wajib diisi!";
    } elseif ($kontak === '') {
        $error = "Kolom Kontak Pelapor wajib diisi!";
    } elseif (!validasi_kontak($kontak)) {
        $error = "Kontak tidak valid! Isi dengan nomor HP berawalan 08... atau +62... (10-15 digit) atau alamat email yang benar.";
    } elseif (!in_array($status, $daftar_status, true)) {
        $error = "Pilihan status laporan tidak valid.";
    } elseif ($is_admin && !in_array($status_verifikasi, $daftar_verifikasi, true)) {
        $error = "Pilihan status verifikasi tidak valid.";
    } elseif ($is_admin && $status_verifikasi === 'Tidak Valid' && $catatan_admin === '') {
        $error = "Catatan petugas wajib diisi jika laporan ditandai Tidak Valid!";
    } else {
        // validasi data ganda sesuai tipe, nama barang, tanggal, dan lokasi
        $stmt_dup = mysqli_prepare(
            $koneksi,
            "SELECT id_laporan FROM laporan_barang WHERE tipe = ? AND nama_barang = ? AND tanggal = ? AND lokasi = ? LIMIT 1"
        );
        mysqli_stmt_bind_param($stmt_dup, "ssss", $tipe, $nama_barang, $tanggal, $lokasi);
        mysqli_stmt_execute($stmt_dup);
        $ada_duplikat = mysqli_num_rows(mysqli_stmt_get_result($stmt_dup)) > 0;
        mysqli_stmt_close($stmt_dup);

        if ($ada_duplikat) {
            $error = "Laporan serupa untuk barang, tanggal, dan lokasi tersebut sudah terdaftar!";
        }
    }

    $foto_baru = '';

    if ($error === '') {
        if (!isset($_FILES['foto']) || $_FILES['foto']['error'] === UPLOAD_ERR_NO_FILE) {
            $error = "Foto bukti barang wajib diunggah.";
        } elseif (!proses_upload_berkas('foto', 'foto', ['jpg', 'jpeg', 'png', 'webp'], 2 * 1024 * 1024, $foto_baru, $error)) {
            $foto_baru = '';
        }
    }

    if ($error === '') {
        $stmt_cek_pel = mysqli_prepare($koneksi, "SELECT id_pelapor FROM pelapor WHERE nim = ? LIMIT 1");
        mysqli_stmt_bind_param($stmt_cek_pel, "s", $nim);
        mysqli_stmt_execute($stmt_cek_pel);
        $pel_lama = mysqli_fetch_assoc(mysqli_stmt_get_result($stmt_cek_pel));
        mysqli_stmt_close($stmt_cek_pel);

        if ($pel_lama) {
            $id_pelapor = (int) $pel_lama['id_pelapor'];
            $stmt_upd_pel = mysqli_prepare($koneksi, "UPDATE pelapor SET nama = ?, kontak = ? WHERE id_pelapor = ?");
            mysqli_stmt_bind_param($stmt_upd_pel, "ssi", $nama_pelapor, $kontak, $id_pelapor);
            mysqli_stmt_execute($stmt_upd_pel);
            mysqli_stmt_close($stmt_upd_pel);
        } else {
            $stmt_ins_pel = mysqli_prepare($koneksi, "INSERT INTO pelapor (nama, nim, kontak) VALUES (?, ?, ?)");
            mysqli_stmt_bind_param($stmt_ins_pel, "sss", $nama_pelapor, $nim, $kontak);
            mysqli_stmt_execute($stmt_ins_pel);
            $id_pelapor = (int) mysqli_insert_id($koneksi);
            mysqli_stmt_close($stmt_ins_pel);
        }

        $foto_db           = ($foto_baru !== '') ? $foto_baru : null;
        $catatan_db        = ($is_admin && $catatan_admin !== '') ? $catatan_admin : null;
        $verifikasi_simpan = $is_admin ? $status_verifikasi : 'Menunggu';
        $sql_simpan        = "INSERT INTO laporan_barang (id_kategori, id_pelapor, tipe, nama_barang, tanggal, lokasi, ciri, status, foto, status_verifikasi, catatan_admin)
                              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)";
        $stmt_simpan       = mysqli_prepare($koneksi, $sql_simpan);
        mysqli_stmt_bind_param($stmt_simpan, "iisssssssss", $id_kategori, $id_pelapor, $tipe, $nama_barang, $tanggal, $lokasi, $ciri, $status, $foto_db, $verifikasi_simpan, $catatan_db);
        $berhasil = mysqli_stmt_execute($stmt_simpan);
        $id_baru  = (int) mysqli_insert_id($koneksi);
        mysqli_stmt_close($stmt_simpan);

        if ($berhasil) {
            if ($is_admin) {
                $nama_petugas = trim((string) ($_SESSION['nama'] ?? 'Admin'));
                catat_notifikasi(
                    $koneksi,
                    $_SESSION['id_user'],
                    'tambah',
                    "Anda ({$nama_petugas}) menambahkan laporan {$tipe} '{$nama_barang}' di lokasi {$lokasi} dengan status penyelesaian '{$status}' dan verifikasi '{$verifikasi_simpan}'.",
                    "detail_laporan.php?id=" . $id_baru,
                    "Laporan Baru Ditambahkan — {$nama_barang}"
                );
                $nama_tujuan    = kirim_notif_hasil_admin($koneksi, $id_baru, $nama_barang, $verifikasi_simpan, '', $status, $catatan_admin, $id_target_mhs, false);
                $id_pemilik_usr = cari_id_user_by_nim($koneksi, $nim);
                if ($id_pemilik_usr > 0 && $id_pemilik_usr !== $id_target_mhs && $id_pemilik_usr !== (int) $_SESSION['id_user'] && in_array($verifikasi_simpan, ['Valid', 'Tidak Valid'], true)) {
                    $nama_pem = kirim_notif_hasil_admin($koneksi, $id_baru, $nama_barang, $verifikasi_simpan, '', $status, $catatan_admin, $id_pemilik_usr, false);
                    if ($nama_tujuan === '' && $nama_pem !== '') {
                        $nama_tujuan = $nama_pem;
                    }
                }
                $tambahan    = $nama_tujuan !== '' ? " dan notifikasi terkirim ke {$nama_tujuan}" : "";
                $_SESSION['sukses'] = ($verifikasi_simpan === 'Menunggu')
                    ? "Laporan tersimpan dengan status {$status} dan menunggu verifikasi petugas{$tambahan}."
                    : "Laporan tersimpan dengan status {$status} ({$verifikasi_simpan}){$tambahan}.";
            } else {
                catat_notifikasi(
                    $koneksi,
                    $_SESSION['id_user'],
                    'tambah',
                    "Laporan {$tipe} Anda untuk barang '{$nama_barang}' di lokasi {$lokasi} berhasil tersimpan dengan status Aktif dan saat ini menunggu konfirmasi petugas Admin sebelum tampil di Beranda.",
                    "detail_laporan.php?id=" . $id_baru,
                    "Laporan Terkirim & Menunggu Verifikasi — {$nama_barang}"
                );
                kirim_notifikasi_ke_admin(
                    $koneksi,
                    'tambah',
                    "Mahasiswa {$nama_pelapor} ({$nim}) mengirimkan laporan {$tipe} baru untuk barang '{$nama_barang}' di {$lokasi}. Silakan cek dan verifikasi laporan agar dapat ditayangkan di Beranda.",
                    "detail_laporan.php?id=" . $id_baru,
                    "Laporan Baru Menunggu Verifikasi — {$nama_barang}"
                );
                $_SESSION['sukses'] = "Laporan tersimpan dengan status Aktif dan menunggu verifikasi petugas.";
            }
            header("Location: detail_laporan.php?id=" . $id_baru);
            exit;
        } else {
            hapus_file_upload($foto_baru);
            $error = "Gagal menyimpan laporan ke database.";
        }
    }
}

$res_kategori     = mysqli_query($koneksi, "SELECT * FROM kategori_barang ORDER BY nama_kategori ASC");
$daftar_mahasiswa = $is_admin ? daftar_mahasiswa_notif($koneksi) : [];

$judul_halaman = "Tambah Laporan";
require_once 'includes/header.php';
?>

<section class="<?php echo $kelas_banner; ?>">
    <div>
        <h2>Tambah Laporan Barang Baru</h2>
        <p class="subjudul">Isi rincian barang hilang atau barang temuan dengan lengkap dan jelas.</p>
    </div>
    <a href="laporan.php" class="btn btn-banner-putih btn-kecil btn-pil">&larr; Kembali ke Katalog</a>
</section>

<?php if ($error !== ''): ?>
    <div class="alert alert-gagal">
        <div><strong>Validasi Gagal:</strong> <?php echo aman($error); ?></div>
        <button type="button" class="alert-tutup" onclick="tutupAlert(this)">&times;</button>
    </div>
<?php endif; ?>

<section class="kartu mb-0">
    <div class="kartu-body">
        <form method="POST" action="tambah_laporan.php" enctype="multipart/form-data" novalidate onsubmit="return validasiForm(this)" class="grid-form-2">
            <div>
                <div class="form-seksi">1. Informasi Barang</div>

                <div class="form-baris-2">
                    <div class="form-grup">
                        <label for="tipe" class="form-label">Tipe Laporan <span class="wajib">*</span></label>
                        <select id="tipe" name="tipe" class="form-select" required>
                            <option value="Hilang" <?php echo $tipe === 'Hilang' ? 'selected' : ''; ?>>Barang Hilang (Saya kehilangan barang)</option>
                            <option value="Ditemukan" <?php echo $tipe === 'Ditemukan' ? 'selected' : ''; ?>>Barang Ditemukan (Saya menemukan barang)</option>
                        </select>
                    </div>

                    <div class="form-grup">
                        <label for="id_kategori" class="form-label">Kategori Barang <span class="wajib">*</span></label>
                        <select id="id_kategori" name="id_kategori" class="form-select" required>
                            <option value="">-- Pilih Kategori Barang --</option>
                            <?php while ($kat = mysqli_fetch_assoc($res_kategori)): ?>
                                <option value="<?php echo (int) $kat['id_kategori']; ?>" <?php echo $id_kategori === (int) $kat['id_kategori'] ? 'selected' : ''; ?>>
                                    <?php echo aman($kat['nama_kategori']); ?>
                                </option>
                            <?php endwhile; ?>
                        </select>
                    </div>
                </div>

                <div class="form-grup">
                    <label for="nama_barang" class="form-label">Nama Barang <span class="wajib">*</span></label>
                    <input
                        type="text"
                        id="nama_barang"
                        name="nama_barang"
                        class="form-input"
                        placeholder="Contoh: KTM Polibatam, Kunci Motor Honda PCX, Tumbler Hitam"
                        value="<?php echo aman($nama_barang); ?>"
                        required
                    >
                </div>

                <div class="form-baris-2">
                    <div class="form-grup">
                        <label for="tanggal" class="form-label">Tanggal Kejadian <span class="wajib">*</span></label>
                        <input type="date" id="tanggal" name="tanggal" class="form-input" min="2020-01-01" max="<?php echo date('Y-m-d'); ?>" value="<?php echo aman($tanggal); ?>" required>
                    </div>

                    <div class="form-grup">
                        <label for="lokasi" class="form-label">Lokasi di Kampus <span class="wajib">*</span></label>
                        <input
                            type="text"
                            id="lokasi"
                            name="lokasi"
                            list="pilihan_lokasi"
                            class="form-input"
                            placeholder="Gedung Utama, Kantin Kampus, dll."
                            value="<?php echo aman($lokasi); ?>"
                            required
                        >
                        <datalist id="pilihan_lokasi">
                            <option value="Gedung Utama">
                            <option value="Kantin Kampus">
                            <option value="Perpustakaan">
                            <option value="Parkiran Motor">
                            <option value="Lab Komputer">
                            <option value="Gedung Techno">
                        </datalist>
                    </div>
                </div>

                <div class="form-grup">
                    <label for="ciri" class="form-label">Ciri-Ciri / Keterangan Detail <span class="wajib">*</span></label>
                    <textarea
                        id="ciri"
                        name="ciri"
                        rows="4"
                        class="form-textarea"
                        placeholder="Jelaskan warna, merek, stiker, atau posisi detail barang..."
                        required
                    ><?php echo aman($ciri); ?></textarea>
                </div>

                <div class="form-seksi mt-3">3. Foto Barang</div>

                <div class="kotak-upload-foto">
                    <div class="form-grup mb-0">
                        <label for="foto" class="form-label">Unggah Foto Barang <span class="wajib">*</span></label>
                        <input
                            type="file"
                            id="foto"
                            name="foto"
                            class="form-input"
                            accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                            onchange="pratinjauFoto(this, 'kotakPratinjauFoto')"
                            required
                        >
                        <div class="teks-kecil teks-redup mt-2">Wajib menyertakan foto bukti barang. Format JPG, JPEG, PNG, atau WebP (maks. 2 MB).</div>
                        <div id="kotakPratinjauFoto" class="kotak-pratinjau" style="display: none;"></div>
                    </div>
                </div>
            </div>

            <div>
                <div class="form-seksi"><?php echo $is_admin ? '2. Data Pelapor &amp; Status' : '2. Data Pelapor'; ?></div>

                <?php if ($is_admin): ?>
                    <div class="form-grup">
                        <label for="status" class="form-label">Status Penyelesaian <span class="wajib">*</span></label>
                        <select id="status" name="status" class="form-select">
                            <?php foreach ($daftar_status as $st): ?>
                                <option value="<?php echo aman($st); ?>" <?php echo $status === $st ? 'selected' : ''; ?>>
                                    <?php echo aman($st); ?>
                                </option>
                            <?php endforeach; ?>
                        </select>
                    </div>

                    <div class="form-grup">
                        <label for="status_verifikasi" class="form-label">Status Verifikasi Publik <span class="wajib">*</span></label>
                        <select id="status_verifikasi" name="status_verifikasi" class="form-select">
                            <option value="Valid" <?php echo $status_verifikasi === 'Valid' ? 'selected' : ''; ?>>Valid (Tampilkan di Beranda)</option>
                            <option value="Menunggu" <?php echo $status_verifikasi === 'Menunggu' ? 'selected' : ''; ?>>Menunggu Verifikasi</option>
                            <option value="Tidak Valid" <?php echo $status_verifikasi === 'Tidak Valid' ? 'selected' : ''; ?>>Tidak Valid (Sembunyikan)</option>
                        </select>
                    </div>

                    <div class="form-grup">
                        <label for="id_user_notif" class="form-label">Kirim Notifikasi ke Mahasiswa</label>
                        <select id="id_user_notif" name="id_user_notif" class="form-select">
                            <option value="0">-- Tidak Kirim Notifikasi --</option>
                            <?php foreach ($daftar_mahasiswa as $mhs): ?>
                                <option value="<?php echo (int) $mhs['id_user']; ?>" <?php echo $id_target_mhs === (int) $mhs['id_user'] ? 'selected' : ''; ?>>
                                    <?php echo aman($mhs['nama'] . ' (' . $mhs['nim'] . ')'); ?>
                                </option>
                            <?php endforeach; ?>
                        </select>
                    </div>

                    <div class="form-grup">
                        <label for="catatan_admin" class="form-label">Catatan Admin (Wajib jika Tidak Valid)</label>
                        <textarea id="catatan_admin" name="catatan_admin" rows="2" class="form-textarea" maxlength="255" placeholder="Wajib diisi jika ditandai Tidak Valid..."><?php echo aman($catatan_admin); ?></textarea>
                    </div>
                <?php endif; ?>

                <div class="form-grup">
                    <label for="nama_pelapor" class="form-label">Nama Pelapor <span class="wajib">*</span></label>
                    <input type="text" id="nama_pelapor" name="nama_pelapor" class="form-input" value="<?php echo aman($nama_pelapor); ?>" required>
                </div>

                <div class="form-grup">
                    <label for="nim" class="form-label">NIM / Identitas Pelapor <span class="wajib">*</span></label>
                    <input
                        type="text"
                        id="nim"
                        name="nim"
                        class="form-input"
                        value="<?php echo aman($nim); ?>"
                        <?php echo (!$is_admin && !empty($_SESSION['nim'])) ? 'readonly' : ''; ?>
                        required
                    >
                </div>

                <div class="form-grup">
                    <label for="kontak" class="form-label">No. HP (08... / +62...) atau Email Pelapor <span class="wajib">*</span></label>
                    <input
                        type="text"
                        id="kontak"
                        name="kontak"
                        class="form-input"
                        placeholder="Contoh: 081277665544, +6281277665544, atau email@polibatam.ac.id"
                        value="<?php echo aman($kontak); ?>"
                        required
                    >
                </div>

                <?php if (!$is_admin): ?>
                    <div class="kotak-info-verifikasi mb-2">
                        Laporan baru berstatus <strong>Menunggu Verifikasi Admin</strong> dan baru akan muncul di Beranda setelah dikonfirmasi valid oleh petugas.
                    </div>
                <?php endif; ?>

                <div class="grup-tombol mt-3">
                    <button type="submit" class="btn btn-utama">Simpan Laporan</button>
                    <a href="laporan.php" class="btn btn-sekunder">Batal</a>
                </div>
            </div>
        </form>
    </div>
</section>

<?php require_once 'includes/footer.php'; ?>