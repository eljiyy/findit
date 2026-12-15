<?php
// ============================================================================
// FILE: laporan.php
// Fungsi: Menampilkan daftar seluruh laporan barang, pencarian & filter SQL,
//         serta menghapus laporan sesuai hak akses Admin / Mahasiswa pemilik.
// ============================================================================

require_once 'koneksi.php';
cek_login();

$is_admin = ($_SESSION['role'] === 'admin');
$nim_user = isset($_SESSION['nim']) ? $_SESSION['nim'] : '';

// ============================================================================
// A. PROSES HAPUS LAPORAN (laporan.php?aksi=hapus&id=...)
// ============================================================================
if (isset($_GET['aksi']) && $_GET['aksi'] === 'hapus' && isset($_GET['id'])) {
    $id_hapus = (int) $_GET['id'];

    // Ambil data laporan dan NIM pelapor untuk mengecek hak akses
    $sql_cek = "SELECT laporan_barang.id_laporan, laporan_barang.nama_barang, pelapor.nim AS nim_pelapor
                FROM laporan_barang
                JOIN pelapor ON laporan_barang.id_pelapor = pelapor.id_pelapor
                WHERE laporan_barang.id_laporan = $id_hapus
                LIMIT 1";
    $res_cek  = mysqli_query($koneksi, $sql_cek);
    $data_lap = mysqli_fetch_assoc($res_cek);

    if (!$data_lap) {
        $_SESSION['gagal'] = "Data laporan tidak ditemukan.";
    } elseif (!$is_admin && $data_lap['nim_pelapor'] !== $nim_user) {
        $_SESSION['gagal'] = "Akses ditolak! Anda hanya dapat menghapus laporan milik Anda sendiri.";
    } else {
        $hapus = mysqli_query($koneksi, "DELETE FROM laporan_barang WHERE id_laporan = $id_hapus");
        if ($hapus) {
            $_SESSION['sukses'] = "Laporan '" . $data_lap['nama_barang'] . "' berhasil dihapus.";
        } else {
            $_SESSION['gagal'] = "Gagal menghapus laporan.";
        }
    }

    header("Location: laporan.php");
    exit;
}

// ============================================================================
// B. AMBIL FILTER PENCARIAN DARI FORM ($_GET)
// ============================================================================
$kata_kunci  = isset($_GET['kata_kunci']) ? trim($_GET['kata_kunci']) : '';
$id_kategori = isset($_GET['id_kategori']) ? (int) $_GET['id_kategori'] : 0;
$lokasi      = isset($_GET['lokasi']) ? trim($_GET['lokasi']) : '';
$tipe        = isset($_GET['tipe']) ? trim($_GET['tipe']) : '';
$status      = isset($_GET['status']) ? trim($_GET['status']) : '';

$res_kategori = mysqli_query($koneksi, "SELECT * FROM kategori_barang ORDER BY nama_kategori ASC");
$res_lokasi   = mysqli_query($koneksi, "SELECT DISTINCT lokasi FROM laporan_barang ORDER BY lokasi ASC");

// ============================================================================
// C. SUSUN QUERY SQL PENCARIAN & FILTER SECARA LANGSUNG
// ============================================================================
$sql = "SELECT laporan_barang.*, kategori_barang.nama_kategori,
               pelapor.nama AS nama_pelapor, pelapor.nim AS nim_pelapor
        FROM laporan_barang
        JOIN kategori_barang ON laporan_barang.id_kategori = kategori_barang.id_kategori
        JOIN pelapor ON laporan_barang.id_pelapor = pelapor.id_pelapor
        WHERE 1=1";

// Filter 1: Kata kunci nama barang atau ciri-ciri (LIKE)
if ($kata_kunci !== '') {
    $kata_aman = mysqli_real_escape_string($koneksi, $kata_kunci);
    $sql .= " AND (laporan_barang.nama_barang LIKE '%$kata_aman%' OR laporan_barang.ciri LIKE '%$kata_aman%')";
}

// Filter 2: Kategori barang
if ($id_kategori > 0) {
    $sql .= " AND laporan_barang.id_kategori = $id_kategori";
}

// Filter 3: Lokasi kampus
if ($lokasi !== '') {
    $lokasi_aman = mysqli_real_escape_string($koneksi, $lokasi);
    $sql .= " AND laporan_barang.lokasi = '$lokasi_aman'";
}

// Filter 4: Tipe laporan
if ($tipe === 'Hilang' || $tipe === 'Ditemukan') {
    $tipe_aman = mysqli_real_escape_string($koneksi, $tipe);
    $sql .= " AND laporan_barang.tipe = '$tipe_aman'";
}

// Filter 5: Status laporan (4 status PRO-13)
$daftar_status = ['Aktif', 'Cocok/Ditemukan', 'Dikembalikan', 'Ditutup'];
if (in_array($status, $daftar_status, true)) {
    $status_aman = mysqli_real_escape_string($koneksi, $status);
    $sql .= " AND laporan_barang.status = '$status_aman'";
}

$sql .= " ORDER BY laporan_barang.tanggal DESC, laporan_barang.id_laporan DESC";

$result      = mysqli_query($koneksi, $sql);
$jumlah_data = mysqli_num_rows($result);

$judul_halaman = "Daftar Laporan";
require_once 'includes/header.php';
?>

<div class="header-halaman">
    <div>
        <h2>Daftar &amp; Pencarian Laporan Barang</h2>
        <p class="subjudul">Filter laporan berdasarkan kata kunci, kategori, lokasi, tipe, dan status.</p>
    </div>
    <a href="tambah_laporan.php" class="btn btn-utama">+ Tambah Laporan</a>
</div>

<!-- Form Pencarian & Filter -->
<section class="kartu">
    <div class="kartu-body">
        <form method="GET" action="laporan.php" class="baris-filter-5">
            <div>
                <label for="kata_kunci" class="form-label">Kata Kunci</label>
                <input
                    type="text"
                    id="kata_kunci"
                    name="kata_kunci"
                    class="form-input"
                    placeholder="Nama barang / ciri..."
                    value="<?php echo aman($kata_kunci); ?>"
                >
            </div>

            <div>
                <label for="id_kategori" class="form-label">Kategori</label>
                <select id="id_kategori" name="id_kategori" class="form-select">
                    <option value="0">Semua Kategori</option>
                    <?php while ($kat = mysqli_fetch_assoc($res_kategori)): ?>
                        <option value="<?php echo (int) $kat['id_kategori']; ?>" <?php echo $id_kategori === (int) $kat['id_kategori'] ? 'selected' : ''; ?>>
                            <?php echo aman($kat['nama_kategori']); ?>
                        </option>
                    <?php endwhile; ?>
                </select>
            </div>

            <div>
                <label for="lokasi" class="form-label">Lokasi</label>
                <select id="lokasi" name="lokasi" class="form-select">
                    <option value="">Semua Lokasi</option>
                    <?php while ($lok = mysqli_fetch_assoc($res_lokasi)): ?>
                        <option value="<?php echo aman($lok['lokasi']); ?>" <?php echo $lokasi === $lok['lokasi'] ? 'selected' : ''; ?>>
                            <?php echo aman($lok['lokasi']); ?>
                        </option>
                    <?php endwhile; ?>
                </select>
            </div>

            <div>
                <label for="tipe" class="form-label">Tipe</label>
                <select id="tipe" name="tipe" class="form-select">
                    <option value="">Semua Tipe</option>
                    <option value="Hilang" <?php echo $tipe === 'Hilang' ? 'selected' : ''; ?>>Hilang</option>
                    <option value="Ditemukan" <?php echo $tipe === 'Ditemukan' ? 'selected' : ''; ?>>Ditemukan</option>
                </select>
            </div>

            <div>
                <label for="status" class="form-label">Status</label>
                <select id="status" name="status" class="form-select">
                    <option value="">Semua Status</option>
                    <?php foreach ($daftar_status as $st): ?>
                        <option value="<?php echo aman($st); ?>" <?php echo $status === $st ? 'selected' : ''; ?>>
                            <?php echo aman($st); ?>
                        </option>
                    <?php endforeach; ?>
                </select>
            </div>

            <div class="grup-tombol">
                <button type="submit" class="btn btn-gelap">Filter</button>
                <?php if ($kata_kunci !== '' || $id_kategori > 0 || $lokasi !== '' || $tipe !== '' || $status !== ''): ?>
                    <a href="laporan.php" class="btn btn-sekunder">Reset</a>
                <?php endif; ?>
            </div>
        </form>
    </div>
</section>

<!-- Tabel Hasil Daftar Laporan -->
<section class="kartu">
    <div class="kartu-header">
        <span class="teks-kecil teks-redup">Menampilkan <strong><?php echo (int) $jumlah_data; ?></strong> data laporan</span>
        <?php if (!$is_admin): ?>
            <span class="teks-kecil teks-redup">Catatan: Mahasiswa hanya dapat mengubah/menghapus laporan miliknya sendiri.</span>
        <?php endif; ?>
    </div>
    <div class="tabel-responsif">
        <table class="tabel-data">
            <thead>
                <tr>
                    <th>No</th>
                    <th>Tanggal</th>
                    <th>Tipe</th>
                    <th>Nama Barang</th>
                    <th>Kategori</th>
                    <th>Lokasi</th>
                    <th>Pelapor</th>
                    <th>Status</th>
                    <th class="teks-kanan">Aksi</th>
                </tr>
            </thead>
            <tbody>
                <?php if ($jumlah_data === 0): ?>
                    <tr>
                        <td colspan="9">
                            <div class="kotak-kosong">
                                <h3>Data tidak ditemukan</h3>
                                <p class="teks-redup teks-kecil mb-2">
                                    Tidak ada laporan barang yang cocok dengan pencarian Anda.
                                </p>
                                <a href="laporan.php" class="btn btn-sekunder btn-kecil">Reset Filter</a>
                            </div>
                        </td>
                    </tr>
                <?php else: ?>
                    <?php
                    $no = 1;
                    while ($row = mysqli_fetch_assoc($result)):
                        $boleh_kelola = $is_admin || ($nim_user !== '' && $row['nim_pelapor'] === $nim_user);
                    ?>
                        <tr>
                            <td><?php echo $no++; ?></td>
                            <td class="tanpa-putus teks-kecil"><?php echo aman(format_tanggal_indo($row['tanggal'])); ?></td>
                            <td><?php echo badge_tipe($row['tipe']); ?></td>
                            <td class="teks-tebal"><?php echo aman($row['nama_barang']); ?></td>
                            <td><?php echo aman($row['nama_kategori']); ?></td>
                            <td><?php echo aman($row['lokasi']); ?></td>
                            <td class="teks-kecil">
                                <div><?php echo aman($row['nama_pelapor']); ?></div>
                                <div class="teks-redup"><?php echo aman($row['nim_pelapor']); ?></div>
                            </td>
                            <td><?php echo badge_status($row['status']); ?></td>
                            <td class="teks-kanan tanpa-putus">
                                <a href="detail_laporan.php?id=<?php echo (int) $row['id_laporan']; ?>" class="btn btn-sekunder btn-kecil">Detail</a>

                                <?php if ($boleh_kelola): ?>
                                    <a href="edit_laporan.php?id=<?php echo (int) $row['id_laporan']; ?>" class="btn btn-edit btn-kecil">Edit</a>
                                    <a
                                        href="laporan.php?aksi=hapus&id=<?php echo (int) $row['id_laporan']; ?>"
                                        class="btn btn-bahaya btn-kecil"
                                        onclick="return konfirmasiHapus('Yakin ingin menghapus data ini?')"
                                    >Hapus</a>
                                <?php endif; ?>
                            </td>
                        </tr>
                    <?php endwhile; ?>
                <?php endif; ?>
            </tbody>
        </table>
    </div>
</section>

<?php require_once 'includes/footer.php'; ?>
