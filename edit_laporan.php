<?php
require_once 'koneksi.php';
cek_login();

$is_admin = ($_SESSION['role'] === 'admin');
$nim_user = isset($_SESSION['nim']) ? $_SESSION['nim'] : '';

if (isset($_GET['id'])) {
    $id_edit = (int) $_GET['id'];
} elseif (isset($_POST['id_laporan'])) {
    $id_edit = (int) $_POST['id_laporan'];
} else {
    $id_edit = 0;
}

if ($id_edit <= 0) {
    $_SESSION['gagal'] = "ID laporan tidak valid.";
    header("Location: laporan.php");
    exit;
}

$sql_lama = "SELECT laporan_barang.*, pelapor.nama AS nama_pelapor,
                    pelapor.nim AS nim_pelapor, pelapor.kontak AS kontak_pelapor
             FROM laporan_barang
             JOIN pelapor ON laporan_barang.id_pelapor = pelapor.id_pelapor
             WHERE laporan_barang.id_laporan = ?
             LIMIT 1";
$stmt_lama = mysqli_prepare($koneksi, $sql_lama);
mysqli_stmt_bind_param($stmt_lama, "i", $id_edit);
mysqli_stmt_execute($stmt_lama);
$laporan = mysqli_fetch_assoc(mysqli_stmt_get_result($stmt_lama));
mysqli_stmt_close($stmt_lama);

if (!$laporan) {
    $_SESSION['gagal'] = "Data laporan tidak ditemukan.";
    header("Location: laporan.php");
    exit;
}

$verifikasi_lama_awal = $laporan['status_verifikasi'] ?? 'Valid';
if (!$is_admin && ($nim_user === '' || $laporan['nim_pelapor'] !== $nim_user)) {
    $_SESSION['gagal'] = "Akses ditolak! Laporan hanya bisa diubah oleh pemiliknya jika ditandai Tidak Valid oleh petugas.";
    header("Location: laporan.php");
    exit;
}

if (!$is_admin && $verifikasi_lama_awal !== 'Tidak Valid') {
    $_SESSION['gagal'] = "Laporan tidak dapat diubah. Laporan mahasiswa hanya bisa diubah apabila sudah ditandai Tidak Valid oleh petugas.";
    header("Location: laporan.php");
    exit;
}

$tipe         = $laporan['tipe'];
$nama_barang  = $laporan['nama_barang'];
$id_kategori  = (int) $laporan['id_kategori'];
$tanggal      = $laporan['tanggal'];
$lokasi       = $laporan['lokasi'];
$ciri         = $laporan['ciri'];
$status_lama       = $laporan['status'];
$status            = $status_lama;
$verifikasi_lama   = $laporan['status_verifikasi'] ?? 'Valid';
$status_verifikasi = $verifikasi_lama;
$catatan_admin     = $laporan['catatan_admin'] ?? '';
$id_target_mhs     = $is_admin ? cari_id_user_by_nim($koneksi, $laporan['nim_pelapor']) : 0;
$nama_pelapor      = $laporan['nama_pelapor'];
$nim               = $laporan['nim_pelapor'];
$kontak            = $laporan['kontak_pelapor'];
$foto_lama         = $laporan['foto'] ?? '';
$jalur_foto_lama   = tampilkan_foto_barang($foto_lama);
$punya_foto_lama   = !empty($jalur_foto_lama);

$error             = "";
$daftar_status     = ['Aktif', 'Cocok/Ditemukan', 'Dikembalikan', 'Ditutup'];
$daftar_verifikasi = ['Menunggu', 'Valid', 'Tidak Valid'];

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $tipe         = isset($_POST['tipe']) ? trim($_POST['tipe']) : '';
    $nama_barang  = isset($_POST['nama_barang']) ? trim($_POST['nama_barang']) : '';
    $id_kategori  = isset($_POST['id_kategori']) ? (int) $_POST['id_kategori'] : 0;
    $tanggal      = isset($_POST['tanggal']) ? trim($_POST['tanggal']) : '';
    $lokasi       = isset($_POST['lokasi']) ? trim($_POST['lokasi']) : '';
    $ciri              = isset($_POST['ciri']) ? trim($_POST['ciri']) : '';
    $status            = ($is_admin && isset($_POST['status'])) ? trim($_POST['status']) : $status_lama;
    $status_verifikasi = ($is_admin && isset($_POST['status_verifikasi'])) ? trim($_POST['status_verifikasi']) : ($verifikasi_lama === 'Tidak Valid' ? 'Menunggu' : $verifikasi_lama);
    $catatan_admin     = ($is_admin && isset($_POST['catatan_admin'])) ? trim($_POST['catatan_admin']) : ($laporan['catatan_admin'] ?? '');
    $id_target_mhs     = ($is_admin && isset($_POST['id_user_notif'])) ? (int) $_POST['id_user_notif'] : $id_target_mhs;
    $nama_pelapor      = isset($_POST['nama_pelapor']) ? trim($_POST['nama_pelapor']) : '';
    $nim               = !$is_admin ? $laporan['nim_pelapor'] : (isset($_POST['nim']) ? trim($_POST['nim']) : '');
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
    }

    $foto_baru = '';

    if ($error === '') {
        if (!$punya_foto_lama && (!isset($_FILES['foto']) || $_FILES['foto']['error'] === UPLOAD_ERR_NO_FILE)) {
            $error = "Foto bukti barang wajib diunggah.";
        } elseif (!proses_upload_berkas('foto', 'foto', ['jpg', 'jpeg', 'png', 'webp'], 2 * 1024 * 1024, $foto_baru, $error)) {
            $foto_baru = '';
        }
    }

    if ($error === '') {
        $stmt_cek_pel = mysqli_prepare($koneksi, "SELECT id_pelapor FROM pelapor WHERE nim = ? LIMIT 1");
        mysqli_stmt_bind_param($stmt_cek_pel, "s", $nim);
        mysqli_stmt_execute($stmt_cek_pel);
        $pel_ada = mysqli_fetch_assoc(mysqli_stmt_get_result($stmt_cek_pel));
        mysqli_stmt_close($stmt_cek_pel);

        if ($pel_ada) {
            $id_pelapor = (int) $pel_ada['id_pelapor'];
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

        $foto_simpan    = ($foto_baru !== '') ? $foto_baru : ($foto_lama !== '' ? $foto_lama : null);
        $catatan_simpan = ($is_admin && $catatan_admin !== '') ? $catatan_admin : null;

        $sql_update = "UPDATE laporan_barang
                       SET id_kategori = ?, id_pelapor = ?, tipe = ?, nama_barang = ?,
                           tanggal = ?, lokasi = ?, ciri = ?, status = ?, foto = ?,
                           status_verifikasi = ?, catatan_admin = ?
                       WHERE id_laporan = ?";
        $stmt_upd = mysqli_prepare($koneksi, $sql_update);
        mysqli_stmt_bind_param($stmt_upd, "iisssssssssi", $id_kategori, $id_pelapor, $tipe, $nama_barang, $tanggal, $lokasi, $ciri, $status, $foto_simpan, $status_verifikasi, $catatan_simpan, $id_edit);
        $berhasil = mysqli_stmt_execute($stmt_upd);
        mysqli_stmt_close($stmt_upd);

        if ($berhasil) {
            if ($foto_baru !== '' && $foto_lama !== '') {
                hapus_file_upload($foto_lama);
            }

            if ($is_admin) {
                $nama_petugas = trim((string) ($_SESSION['nama'] ?? 'Admin'));
                catat_notifikasi(
                    $koneksi,
                    $_SESSION['id_user'],
                    'edit',
                    "Anda ({$nama_petugas}) memperbarui data laporan '{$nama_barang}' dengan status penyelesaian '{$status}' dan status verifikasi '{$status_verifikasi}'.",
                    "detail_laporan.php?id=" . $id_edit,
                    "Laporan Diperbarui — {$nama_barang}"
                );
                $nama_penerima  = kirim_notif_hasil_admin($koneksi, $id_edit, $nama_barang, $status_verifikasi, $verifikasi_lama, $status, $catatan_admin, $id_target_mhs, true);
                $id_pemilik_usr = cari_id_user_by_nim($koneksi, $nim);
                if ($id_pemilik_usr > 0 && $id_pemilik_usr !== $id_target_mhs && $id_pemilik_usr !== (int) $_SESSION['id_user'] && in_array($status_verifikasi, ['Valid', 'Tidak Valid'], true)) {
                    $nama_pem = kirim_notif_hasil_admin($koneksi, $id_edit, $nama_barang, $status_verifikasi, $verifikasi_lama, $status, $catatan_admin, $id_pemilik_usr, true);
                    if ($nama_penerima === '' && $nama_pem !== '') {
                        $nama_penerima = $nama_pem;
                    }
                }
                $info_notif    = $nama_penerima !== '' ? " dan notifikasi terkirim ke {$nama_penerima}" : "";
                $_SESSION['sukses'] = "Data laporan '$nama_barang' berhasil diperbarui{$info_notif}!";
            } else {
                catat_notifikasi(
                    $koneksi,
                    $_SESSION['id_user'],
                    'edit',
                    "Anda telah memperbaiki data laporan '{$nama_barang}' sesuai catatan petugas. Laporan kini dikirim ulang untuk dicek Admin sebelum ditayangkan di Beranda.",
                    "detail_laporan.php?id=" . $id_edit,
                    "Laporan Diperbaiki & Menunggu Verifikasi — {$nama_barang}"
                );
                kirim_notifikasi_ke_admin(
                    $koneksi,
                    'edit',
                    "Mahasiswa {$nama_pelapor} ({$nim}) telah memperbarui laporan '{$nama_barang}' yang sebelumnya ditandai Tidak Valid. Silakan tinjau dan verifikasi ulang laporan tersebut.",
                    "detail_laporan.php?id=" . $id_edit,
                    "Perbaikan Laporan Menunggu Verifikasi — {$nama_barang}"
                );
                $_SESSION['sukses'] = "Laporan '$nama_barang' sudah diperbarui dan menunggu verifikasi ulang petugas.";
            }
            header("Location: detail_laporan.php?id=" . $id_edit);
            exit;
        } else {
            hapus_file_upload($foto_baru);
            $error = "Gagal memperbarui laporan ke database.";
        }
    }
}

$res_kategori     = mysqli_query($koneksi, "SELECT * FROM kategori_barang ORDER BY nama_kategori ASC");
$daftar_mahasiswa = $is_admin ? daftar_mahasiswa_notif($koneksi) : [];

$judul_halaman = "Edit Laporan";
require_once 'includes/header.php';
?>

<section class="<?php echo $kelas_banner; ?>">
    <div>
        <h2><?php echo $is_admin ? 'Ubah Laporan Barang #' . (int) $id_edit : 'Perbaiki Laporan #' . (int) $id_edit; ?></h2>
        <p class="subjudul"><?php echo $is_admin ? 'Perbarui rincian barang, lokasi, kontak pelapor, atau status penyelesaian.' : 'Perbaiki data laporan sesuai catatan petugas lalu kirim ulang untuk diverifikasi.'; ?></p>
    </div>
    <a href="detail_laporan.php?id=<?php echo (int) $id_edit; ?>" class="btn btn-banner-putih btn-kecil btn-pil">&larr; Kembali ke Detail</a>
</section>

<?php if ($error !== ''): ?>
    <div class="alert alert-gagal">
        <div><strong>Validasi Gagal:</strong> <?php echo aman($error); ?></div>
        <button type="button" class="alert-tutup" onclick="tutupAlert(this)">&times;</button>
    </div>
<?php endif; ?>

<?php if (!$is_admin): ?>
    <div class="kotak-verifikasi tidak-valid mb-3">
        <strong>Laporan Perlu Diperbaiki:</strong> Petugas Admin menandai laporan ini <strong>Tidak Valid</strong>. Perbaiki data laporan di bawah ini lalu klik <strong>Kirim Perbaikan</strong> agar dapat ditinjau ulang.
        <?php if (!empty($laporan['catatan_admin'])): ?>
            <div class="mt-1">Catatan Petugas: <strong><?php echo aman($laporan['catatan_admin']); ?></strong></div>
        <?php endif; ?>
    </div>
<?php endif; ?>

<section class="kartu mb-0">
    <div class="kartu-body">
        <form
            method="POST"
            action="edit_laporan.php?id=<?php echo (int) $id_edit; ?>"
            enctype="multipart/form-data"
            novalidate
            <?php if ($is_admin): ?>
                data-status-lama="<?php echo aman($status_lama); ?>"
                onsubmit="return validasiForm(this) && konfirmasiUbahStatusAdmin(this, 'status')"
            <?php else: ?>
                onsubmit="return validasiForm(this)"
            <?php endif; ?>
            class="grid-form-2"
        >
            <input type="hidden" name="id_laporan" value="<?php echo (int) $id_edit; ?>">

            <div>
                <div class="form-seksi">1. Informasi Barang</div>

                <div class="form-baris-2">
                    <div class="form-grup">
                        <label for="tipe" class="form-label">Tipe Laporan <span class="wajib">*</span></label>
                        <select id="tipe" name="tipe" class="form-select" required>
                            <option value="Hilang" <?php echo $tipe === 'Hilang' ? 'selected' : ''; ?>>Barang Hilang</option>
                            <option value="Ditemukan" <?php echo $tipe === 'Ditemukan' ? 'selected' : ''; ?>>Barang Ditemukan</option>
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
                    <input type="text" id="nama_barang" name="nama_barang" class="form-input" value="<?php echo aman($nama_barang); ?>" required>
                </div>

                <div class="form-baris-2">
                    <div class="form-grup">
                        <label for="tanggal" class="form-label">Tanggal Kejadian <span class="wajib">*</span></label>
                        <input type="date" id="tanggal" name="tanggal" class="form-input" min="2020-01-01" max="<?php echo date('Y-m-d'); ?>" value="<?php echo aman($tanggal); ?>" required>
                    </div>

                    <div class="form-grup">
                        <label for="lokasi" class="form-label">Lokasi di Kampus <span class="wajib">*</span></label>
                        <input type="text" id="lokasi" name="lokasi" list="pilihan_lokasi" class="form-input" value="<?php echo aman($lokasi); ?>" required>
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
                    <textarea id="ciri" name="ciri" rows="4" class="form-textarea" required><?php echo aman($ciri); ?></textarea>
                </div>

                <div class="form-seksi mt-3">3. Foto Barang</div>

                <div class="kotak-upload-foto">
                    <div class="form-grup mb-0">
                        <label for="foto" class="form-label">
                            <?php echo $punya_foto_lama ? 'Ganti Foto Barang' : 'Unggah Foto Barang <span class="wajib">*</span>'; ?>
                        </label>
                        <input
                            type="file"
                            id="foto"
                            name="foto"
                            class="form-input"
                            accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                            onchange="pratinjauFoto(this, 'kotakPratinjauFoto')"
                            <?php echo !$punya_foto_lama ? 'required' : ''; ?>
                        >
                        <div class="teks-kecil teks-redup mt-2">
                            <?php echo $punya_foto_lama
                                ? 'Biarkan kosong jika tidak mengganti foto (JPG, JPEG, PNG, WebP, maks. 2 MB).'
                                : 'Wajib menyertakan foto bukti barang. Format JPG, JPEG, PNG, atau WebP (maks. 2 MB).'; ?>
                        </div>
                        <div
                            id="kotakPratinjauFoto"
                            class="kotak-pratinjau"
                            <?php echo $punya_foto_lama ? 'data-foto-lama="1"' : ''; ?>
                            style="<?php echo $punya_foto_lama ? '' : 'display: none;'; ?>"
                        >
                            <?php if ($punya_foto_lama): ?>
                                <img src="<?php echo aman($jalur_foto_lama); ?>" alt="Foto saat ini" onerror="tanganiGambarRusak(this)">
                                <span class="teks-kecil teks-redup">Foto saat ini: <?php echo aman(basename($foto_lama)); ?></span>
                            <?php endif; ?>
                        </div>
                    </div>
                </div>
            </div>

            <div>
                <div class="form-seksi"><?php echo $is_admin ? '2. Data Pelapor &amp; Status' : '2. Data Pelapor'; ?></div>

                <?php if ($is_admin): ?>
                    <div class="form-grup">
                        <label for="status_verifikasi" class="form-label">Status Verifikasi Admin <span class="wajib">*</span></label>
                        <select id="status_verifikasi" name="status_verifikasi" class="form-select" required>
                            <option value="Valid" <?php echo $status_verifikasi === 'Valid' ? 'selected' : ''; ?>>Valid (Tampilkan di Beranda)</option>
                            <option value="Menunggu" <?php echo $status_verifikasi === 'Menunggu' ? 'selected' : ''; ?>>Menunggu Verifikasi</option>
                            <option value="Tidak Valid" <?php echo $status_verifikasi === 'Tidak Valid' ? 'selected' : ''; ?>>Tidak Valid (Tolak / Sembunyikan)</option>
                        </select>
                    </div>

                    <div class="form-grup">
                        <label for="status" class="form-label">Status Penyelesaian <span class="wajib">*</span></label>
                        <select id="status" name="status" class="form-select" required>
                            <?php foreach ($daftar_status as $st): ?>
                                <option value="<?php echo aman($st); ?>" <?php echo $status === $st ? 'selected' : ''; ?>>
                                    <?php echo aman($st); ?>
                                </option>
                            <?php endforeach; ?>
                        </select>
                    </div>

                    <div class="form-grup">
                        <label for="catatan_admin" class="form-label">Catatan Admin (Wajib jika Tidak Valid)</label>
                        <textarea id="catatan_admin" name="catatan_admin" rows="2" class="form-textarea" maxlength="255" placeholder="Tulis alasan atau keterangan untuk pelapor (wajib jika Tidak Valid)..."><?php echo aman($catatan_admin); ?></textarea>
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
                        <div class="teks-kecil teks-redup mt-2">Notifikasi hasil perubahan/verifikasi akan muncul di halaman Mahasiswa yang dipilih.</div>
                    </div>
                <?php else: ?>
                    <div class="form-grup">
                        <span class="form-label">Status Laporan &amp; Verifikasi</span>
                        <div class="status-readonly-box">
                            <div class="grup-tombol">
                                <?php echo badge_verifikasi($status_verifikasi); ?>
                                <?php echo badge_status($status); ?>
                            </div>
                            <?php if ($catatan_admin !== ''): ?>
                                <div class="teks-kecil mt-2"><strong>Catatan Admin:</strong> <?php echo aman($catatan_admin); ?></div>
                            <?php endif; ?>
                            <div class="teks-kecil teks-redup mt-2">
                                Status verifikasi dan penyelesaian hanya dapat diubah oleh Admin.
                            </div>
                        </div>
                    </div>
                <?php endif; ?>

                <div class="form-grup">
                    <label for="nama_pelapor" class="form-label">Nama Pelapor <span class="wajib">*</span></label>
                    <input type="text" id="nama_pelapor" name="nama_pelapor" class="form-input" value="<?php echo aman($nama_pelapor); ?>" required>
                </div>

                <div class="form-grup">
                    <label for="nim" class="form-label">NIM / Identitas Pelapor <span class="wajib">*</span></label>
                    <input type="text" id="nim" name="nim" class="form-input" value="<?php echo aman($nim); ?>" <?php echo !$is_admin ? 'readonly' : ''; ?> required>
                </div>

                <div class="form-grup">
                    <label for="kontak" class="form-label">No. HP (08... / +62...) atau Email Pelapor <span class="wajib">*</span></label>
                    <input type="text" id="kontak" name="kontak" class="form-input" value="<?php echo aman($kontak); ?>" required>
                </div>

                <div class="grup-tombol mt-3">
                    <button type="submit" class="btn btn-utama"><?php echo $is_admin ? 'Simpan Perubahan' : 'Kirim Perbaikan'; ?></button>
                    <a href="detail_laporan.php?id=<?php echo (int) $id_edit; ?>" class="btn btn-sekunder">Batal</a>
                </div>
            </div>
        </form>
    </div>
</section>

<?php require_once 'includes/footer.php'; ?>