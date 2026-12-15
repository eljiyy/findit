<?php
// ============================================================================
// FILE: tambah_laporan.php
// Fungsi: Form 1 kolom untuk menambah laporan barang hilang atau ditemukan,
//         lengkap dengan validasi input wajib dan penyimpanan data pelapor.
// ============================================================================

require_once 'koneksi.php';
cek_login();

$is_admin = ($_SESSION['role'] === 'admin');

// Nilai awal form
$tipe         = "Hilang";
$nama_barang  = "";
$id_kategori  = 0;
$tanggal      = date('Y-m-d');
$lokasi       = "";
$ciri         = "";
$status       = "Aktif";
$nama_pelapor = (!$is_admin && isset($_SESSION['nama'])) ? $_SESSION['nama'] : '';
$nim          = (!$is_admin && isset($_SESSION['nim'])) ? $_SESSION['nim'] : '';
$kontak       = "";

// Jika mahasiswa sudah pernah tercatat di tabel pelapor, isi nomor HP-nya otomatis
if (!$is_admin && $nim !== '') {
    $nim_aman = mysqli_real_escape_string($koneksi, $nim);
    $res_p    = mysqli_query($koneksi, "SELECT nama, kontak FROM pelapor WHERE nim = '$nim_aman' LIMIT 1");
    if ($row_p = mysqli_fetch_assoc($res_p)) {
        $nama_pelapor = $row_p['nama'];
        $kontak       = $row_p['kontak'];
    }
}

$pesan_error = "";

// Proses penyimpanan saat tombol "Simpan Laporan" diklik
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    // 1. Ambil input dari form
    $tipe         = isset($_POST['tipe']) ? trim($_POST['tipe']) : '';
    $nama_barang  = isset($_POST['nama_barang']) ? trim($_POST['nama_barang']) : '';
    $id_kategori  = isset($_POST['id_kategori']) ? (int) $_POST['id_kategori'] : 0;
    $tanggal      = isset($_POST['tanggal']) ? trim($_POST['tanggal']) : '';
    $lokasi       = isset($_POST['lokasi']) ? trim($_POST['lokasi']) : '';
    $ciri         = isset($_POST['ciri']) ? trim($_POST['ciri']) : '';
    $status       = ($is_admin && isset($_POST['status'])) ? trim($_POST['status']) : 'Aktif';
    $nama_pelapor = isset($_POST['nama_pelapor']) ? trim($_POST['nama_pelapor']) : '';
    $nim          = (!$is_admin && !empty($_SESSION['nim'])) ? $_SESSION['nim'] : (isset($_POST['nim']) ? trim($_POST['nim']) : '');
    $kontak       = isset($_POST['kontak']) ? trim($_POST['kontak']) : '';

    $daftar_status = ['Aktif', 'Cocok/Ditemukan', 'Dikembalikan', 'Ditutup'];

    // 2. Validasi server-side: pastikan seluruh kolom wajib terisi dan kontak valid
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
        $pesan_error = "Semua kolom bertanda bintang (*) termasuk identitas & kontak pelapor wajib diisi!";
    } elseif (!validasi_kontak($kontak)) {
        $pesan_error = "Nomor HP / WhatsApp tidak valid! Masukkan 9 s.d. 15 digit angka (contoh: 081277665544).";
    } elseif (!in_array($status, $daftar_status, true)) {
        $pesan_error = "Pilihan status laporan tidak valid.";
    } else {
        // Amankan seluruh teks sebelum masuk ke query SQL
        $nama_pel_aman = mysqli_real_escape_string($koneksi, $nama_pelapor);
        $nim_aman      = mysqli_real_escape_string($koneksi, $nim);
        $kontak_aman   = mysqli_real_escape_string($koneksi, $kontak);

        // 3. Cek apakah NIM pelapor sudah ada di tabel pelapor
        $cek_pelapor = mysqli_query($koneksi, "SELECT id_pelapor FROM pelapor WHERE nim = '$nim_aman' LIMIT 1");
        $pel_lama    = mysqli_fetch_assoc($cek_pelapor);

        if ($pel_lama) {
            $id_pelapor = (int) $pel_lama['id_pelapor'];
            mysqli_query($koneksi, "UPDATE pelapor SET nama = '$nama_pel_aman', kontak = '$kontak_aman' WHERE id_pelapor = $id_pelapor");
        } else {
            mysqli_query($koneksi, "INSERT INTO pelapor (nama, nim, kontak) VALUES ('$nama_pel_aman', '$nim_aman', '$kontak_aman')");
            $id_pelapor = (int) mysqli_insert_id($koneksi);
        }

        // 4. Simpan data laporan baru ke tabel laporan_barang
        $tipe_aman        = mysqli_real_escape_string($koneksi, $tipe);
        $nama_barang_aman = mysqli_real_escape_string($koneksi, $nama_barang);
        $tanggal_aman     = mysqli_real_escape_string($koneksi, $tanggal);
        $lokasi_aman      = mysqli_real_escape_string($koneksi, $lokasi);
        $ciri_aman        = mysqli_real_escape_string($koneksi, $ciri);
        $status_aman      = mysqli_real_escape_string($koneksi, $status);

        $sql_simpan = "INSERT INTO laporan_barang (id_kategori, id_pelapor, tipe, nama_barang, tanggal, lokasi, ciri, status)
                       VALUES ($id_kategori, $id_pelapor, '$tipe_aman', '$nama_barang_aman', '$tanggal_aman', '$lokasi_aman', '$ciri_aman', '$status_aman')";

        if (mysqli_query($koneksi, $sql_simpan)) {
            $_SESSION['sukses'] = "Laporan barang '$nama_barang' berhasil disimpan!";
            header("Location: laporan.php");
            exit;
        } else {
            $pesan_error = "Gagal menyimpan laporan ke database.";
        }
    }
}

$res_kategori = mysqli_query($koneksi, "SELECT * FROM kategori_barang ORDER BY nama_kategori ASC");

$judul_halaman = "Tambah Laporan";
require_once 'includes/header.php';
?>

<section class="wadah-form-tengah">
    <div class="header-halaman">
        <div>
            <h2>Tambah Laporan Barang Baru</h2>
            <p class="subjudul">Isi data barang hilang atau barang temuan dengan lengkap dan jelas.</p>
        </div>
        <a href="laporan.php" class="btn btn-sekunder btn-kecil">&larr; Kembali</a>
    </div>

    <?php if ($pesan_error !== ''): ?>
        <div class="alert alert-gagal">
            <div><strong>Validasi Gagal:</strong> <?php echo aman($pesan_error); ?></div>
        </div>
    <?php endif; ?>

    <div class="kartu">
        <div class="kartu-body">
            <form method="POST" action="tambah_laporan.php" onsubmit="return validasiForm(this)">
                <div class="form-seksi">1. Informasi Barang</div>

                <div class="form-grup">
                    <label for="tipe" class="form-label">Tipe Laporan <span class="wajib">*</span></label>
                    <select id="tipe" name="tipe" class="form-select" required>
                        <option value="Hilang" <?php echo $tipe === 'Hilang' ? 'selected' : ''; ?>>Barang Hilang (Saya kehilangan barang)</option>
                        <option value="Ditemukan" <?php echo $tipe === 'Ditemukan' ? 'selected' : ''; ?>>Barang Ditemukan (Saya menemukan barang)</option>
                    </select>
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
                    <input
                        type="text"
                        id="lokasi"
                        name="lokasi"
                        list="pilihan_lokasi"
                        class="form-input"
                        placeholder="Contoh: Gedung Utama, Kantin Kampus, Parkiran Motor, Perpustakaan, Lab Komputer"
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

                <div class="form-grup">
                    <label for="ciri" class="form-label">Ciri-Ciri / Keterangan Detail <span class="wajib">*</span></label>
                    <textarea
                        id="ciri"
                        name="ciri"
                        rows="3"
                        class="form-textarea"
                        placeholder="Jelaskan warna, merek, stiker, atau posisi detail barang..."
                        required
                    ><?php echo aman($ciri); ?></textarea>
                </div>

                <?php if ($is_admin): ?>
                    <div class="form-grup">
                        <label for="status" class="form-label">Status Laporan <span class="wajib">*</span></label>
                        <select id="status" name="status" class="form-select">
                            <?php foreach (['Aktif', 'Cocok/Ditemukan', 'Dikembalikan', 'Ditutup'] as $st): ?>
                                <option value="<?php echo aman($st); ?>" <?php echo $status === $st ? 'selected' : ''; ?>>
                                    <?php echo aman($st); ?>
                                </option>
                            <?php endforeach; ?>
                        </select>
                    </div>
                <?php endif; ?>

                <div class="form-seksi mt-3">2. Data Pelapor &amp; Kontak</div>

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
                    <label for="kontak" class="form-label">No. HP / WhatsApp Pelapor <span class="wajib">*</span></label>
                    <input
                        type="text"
                        id="kontak"
                        name="kontak"
                        class="form-input"
                        placeholder="Contoh: 081277665544"
                        value="<?php echo aman($kontak); ?>"
                        required
                    >
                </div>

                <div class="grup-tombol mt-3">
                    <button type="submit" class="btn btn-utama">Simpan Laporan</button>
                    <a href="laporan.php" class="btn btn-sekunder">Batal</a>
                </div>
            </form>
        </div>
    </div>
</section>

<?php require_once 'includes/footer.php'; ?>
