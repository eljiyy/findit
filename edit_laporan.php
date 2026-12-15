<?php
// ============================================================================
// FILE: edit_laporan.php
// Fungsi: Form 1 kolom untuk mengubah laporan barang yang sudah tersimpan.
// ============================================================================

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

// 1. Ambil data laporan lama dari database
$sql_lama = "SELECT laporan_barang.*, pelapor.nama AS nama_pelapor,
                    pelapor.nim AS nim_pelapor, pelapor.kontak AS kontak_pelapor
             FROM laporan_barang
             JOIN pelapor ON laporan_barang.id_pelapor = pelapor.id_pelapor
             WHERE laporan_barang.id_laporan = $id_edit
             LIMIT 1";
$res_lama = mysqli_query($koneksi, $sql_lama);
$laporan  = mysqli_fetch_assoc($res_lama);

if (!$laporan) {
    $_SESSION['gagal'] = "Data laporan tidak ditemukan.";
    header("Location: laporan.php");
    exit;
}

// 2. Cek hak akses: Mahasiswa hanya boleh mengedit laporan miliknya sendiri
if (!$is_admin && $laporan['nim_pelapor'] !== $nim_user) {
    $_SESSION['gagal'] = "Akses ditolak! Anda hanya dapat mengubah laporan milik Anda sendiri.";
    header("Location: laporan.php");
    exit;
}

// Isi nilai awal form dari data database
$tipe         = $laporan['tipe'];
$nama_barang  = $laporan['nama_barang'];
$id_kategori  = (int) $laporan['id_kategori'];
$tanggal      = $laporan['tanggal'];
$lokasi       = $laporan['lokasi'];
$ciri         = $laporan['ciri'];
$status       = $laporan['status'];
$nama_pelapor = $laporan['nama_pelapor'];
$nim          = $laporan['nim_pelapor'];
$kontak       = $laporan['kontak_pelapor'];

$pesan_error   = "";
$daftar_status = ['Aktif', 'Cocok/Ditemukan', 'Dikembalikan', 'Ditutup'];

// 3. Simpan perubahan ketika form dikirim (POST)
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $tipe         = isset($_POST['tipe']) ? trim($_POST['tipe']) : '';
    $nama_barang  = isset($_POST['nama_barang']) ? trim($_POST['nama_barang']) : '';
    $id_kategori  = isset($_POST['id_kategori']) ? (int) $_POST['id_kategori'] : 0;
    $tanggal      = isset($_POST['tanggal']) ? trim($_POST['tanggal']) : '';
    $lokasi       = isset($_POST['lokasi']) ? trim($_POST['lokasi']) : '';
    $ciri         = isset($_POST['ciri']) ? trim($_POST['ciri']) : '';
    $status       = isset($_POST['status']) ? trim($_POST['status']) : $laporan['status'];
    $nama_pelapor = isset($_POST['nama_pelapor']) ? trim($_POST['nama_pelapor']) : '';
    $nim          = !$is_admin ? $laporan['nim_pelapor'] : (isset($_POST['nim']) ? trim($_POST['nim']) : '');
    $kontak       = isset($_POST['kontak']) ? trim($_POST['kontak']) : '';

    if (
        ($tipe !== 'Hilang' && $tipe !== 'Ditemukan') ||
        $nama_barang === '' ||
        $id_kategori <= 0 ||
        $tanggal === '' ||
        $lokasi === '' ||
        $ciri === '' ||
        $nama_pelapor === '' ||
        $nim === '' ||
        $kontak === ''
    ) {
        $pesan_error = "Semua kolom bertanda bintang (*) wajib diisi dengan lengkap!";
    } elseif (!validasi_kontak($kontak)) {
        $pesan_error = "Nomor HP / WhatsApp tidak valid! Masukkan 9 s.d. 15 digit angka.";
    } elseif (!in_array($status, $daftar_status, true)) {
        $pesan_error = "Pilihan status laporan tidak valid.";
    } else {
        $nama_pel_aman = mysqli_real_escape_string($koneksi, $nama_pelapor);
        $nim_aman      = mysqli_real_escape_string($koneksi, $nim);
        $kontak_aman   = mysqli_real_escape_string($koneksi, $kontak);

        // Cari atau buat data pelapor berdasarkan NIM
        $cek_pel = mysqli_query($koneksi, "SELECT id_pelapor FROM pelapor WHERE nim = '$nim_aman' LIMIT 1");
        $pel_ada = mysqli_fetch_assoc($cek_pel);

        if ($pel_ada) {
            $id_pelapor = (int) $pel_ada['id_pelapor'];
            mysqli_query($koneksi, "UPDATE pelapor SET nama = '$nama_pel_aman', kontak = '$kontak_aman' WHERE id_pelapor = $id_pelapor");
        } else {
            mysqli_query($koneksi, "INSERT INTO pelapor (nama, nim, kontak) VALUES ('$nama_pel_aman', '$nim_aman', '$kontak_aman')");
            $id_pelapor = (int) mysqli_insert_id($koneksi);
        }

        // Update data laporan di tabel laporan_barang
        $tipe_aman        = mysqli_real_escape_string($koneksi, $tipe);
        $nama_barang_aman = mysqli_real_escape_string($koneksi, $nama_barang);
        $tanggal_aman     = mysqli_real_escape_string($koneksi, $tanggal);
        $lokasi_aman      = mysqli_real_escape_string($koneksi, $lokasi);
        $ciri_aman        = mysqli_real_escape_string($koneksi, $ciri);
        $status_aman      = mysqli_real_escape_string($koneksi, $status);

        $sql_update = "UPDATE laporan_barang
                       SET id_kategori = $id_kategori,
                           id_pelapor  = $id_pelapor,
                           tipe        = '$tipe_aman',
                           nama_barang = '$nama_barang_aman',
                           tanggal     = '$tanggal_aman',
                           lokasi      = '$lokasi_aman',
                           ciri        = '$ciri_aman',
                           status      = '$status_aman'
                       WHERE id_laporan = $id_edit";

        if (mysqli_query($koneksi, $sql_update)) {
            $_SESSION['sukses'] = "Data laporan '$nama_barang' berhasil diperbarui!";
            header("Location: detail_laporan.php?id=" . $id_edit);
            exit;
        } else {
            $pesan_error = "Gagal memperbarui laporan ke database.";
        }
    }
}

$res_kategori = mysqli_query($koneksi, "SELECT * FROM kategori_barang ORDER BY nama_kategori ASC");

$judul_halaman = "Edit Laporan";
require_once 'includes/header.php';
?>

<section class="wadah-form-tengah">
    <div class="header-halaman">
        <div>
            <h2>Ubah Laporan Barang #<?php echo (int) $id_edit; ?></h2>
            <p class="subjudul">Perbarui rincian barang, lokasi, kontak pelapor, atau status kasus.</p>
        </div>
        <a href="detail_laporan.php?id=<?php echo (int) $id_edit; ?>" class="btn btn-sekunder btn-kecil">&larr; Kembali</a>
    </div>

    <?php if ($pesan_error !== ''): ?>
        <div class="alert alert-gagal">
            <div><strong>Validasi Gagal:</strong> <?php echo aman($pesan_error); ?></div>
        </div>
    <?php endif; ?>

    <div class="kartu">
        <div class="kartu-body">
            <form method="POST" action="edit_laporan.php?id=<?php echo (int) $id_edit; ?>" onsubmit="return validasiForm(this)">
                <input type="hidden" name="id_laporan" value="<?php echo (int) $id_edit; ?>">

                <div class="form-seksi">1. Informasi Barang</div>

                <div class="form-grup">
                    <label for="tipe" class="form-label">Tipe Laporan <span class="wajib">*</span></label>
                    <select id="tipe" name="tipe" class="form-select" required>
                        <option value="Hilang" <?php echo $tipe === 'Hilang' ? 'selected' : ''; ?>>Barang Hilang</option>
                        <option value="Ditemukan" <?php echo $tipe === 'Ditemukan' ? 'selected' : ''; ?>>Barang Ditemukan</option>
                    </select>
                </div>

                <div class="form-grup">
                    <label for="nama_barang" class="form-label">Nama Barang <span class="wajib">*</span></label>
                    <input type="text" id="nama_barang" name="nama_barang" class="form-input" value="<?php echo aman($nama_barang); ?>" required>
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

                <div class="form-grup">
                    <label for="tanggal" class="form-label">Tanggal Kejadian <span class="wajib">*</span></label>
                    <input type="date" id="tanggal" name="tanggal" class="form-input" value="<?php echo aman($tanggal); ?>" required>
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

                <div class="form-grup">
                    <label for="ciri" class="form-label">Ciri-Ciri / Keterangan Detail <span class="wajib">*</span></label>
                    <textarea id="ciri" name="ciri" rows="3" class="form-textarea" required><?php echo aman($ciri); ?></textarea>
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

                <div class="form-seksi mt-3">2. Data Pelapor &amp; Kontak</div>

                <div class="form-grup">
                    <label for="nama_pelapor" class="form-label">Nama Pelapor <span class="wajib">*</span></label>
                    <input type="text" id="nama_pelapor" name="nama_pelapor" class="form-input" value="<?php echo aman($nama_pelapor); ?>" required>
                </div>

                <div class="form-grup">
                    <label for="nim" class="form-label">NIM / Identitas Pelapor <span class="wajib">*</span></label>
                    <input type="text" id="nim" name="nim" class="form-input" value="<?php echo aman($nim); ?>" <?php echo !$is_admin ? 'readonly' : ''; ?> required>
                </div>

                <div class="form-grup">
                    <label for="kontak" class="form-label">No. HP / WhatsApp Pelapor <span class="wajib">*</span></label>
                    <input type="text" id="kontak" name="kontak" class="form-input" value="<?php echo aman($kontak); ?>" required>
                </div>

                <div class="grup-tombol mt-3">
                    <button type="submit" class="btn btn-utama">Simpan Perubahan</button>
                    <a href="detail_laporan.php?id=<?php echo (int) $id_edit; ?>" class="btn btn-sekunder">Batal</a>
                </div>
            </form>
        </div>
    </div>
</section>

<?php require_once 'includes/footer.php'; ?>
