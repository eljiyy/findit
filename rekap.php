<?php
require_once 'koneksi.php';
wajib_admin();

$dari_tanggal   = isset($_GET['dari_tanggal']) ? trim($_GET['dari_tanggal']) : '';
$sampai_tanggal = isset($_GET['sampai_tanggal']) ? trim($_GET['sampai_tanggal']) : '';
$lokasi         = isset($_GET['lokasi']) ? trim($_GET['lokasi']) : '';

if ($dari_tanggal !== '' && !validasi_tanggal($dari_tanggal)) {
    $dari_tanggal = '';
}
if ($sampai_tanggal !== '' && !validasi_tanggal($sampai_tanggal)) {
    $sampai_tanggal = '';
}

$res_lokasi = mysqli_query($koneksi, "SELECT DISTINCT lokasi FROM laporan_barang ORDER BY lokasi ASC");

$rekap_tipe = [
    'Hilang'    => 0,
    'Ditemukan' => 0,
];

$sql_tipe = "SELECT laporan_barang.tipe, COUNT(*) AS jumlah
             FROM laporan_barang
             WHERE (? = '' OR laporan_barang.tanggal >= ?)
               AND (? = '' OR laporan_barang.tanggal <= ?)
               AND (? = '' OR laporan_barang.lokasi = ?)
             GROUP BY laporan_barang.tipe";
$stmt_tipe = mysqli_prepare($koneksi, $sql_tipe);
mysqli_stmt_bind_param($stmt_tipe, "ssssss", $dari_tanggal, $dari_tanggal, $sampai_tanggal, $sampai_tanggal, $lokasi, $lokasi);
mysqli_stmt_execute($stmt_tipe);
$res_tipe = mysqli_stmt_get_result($stmt_tipe);
while ($row = mysqli_fetch_assoc($res_tipe)) {
    if (isset($rekap_tipe[$row['tipe']])) {
        $rekap_tipe[$row['tipe']] = (int) $row['jumlah'];
    }
}
mysqli_stmt_close($stmt_tipe);

$total_tipe = $rekap_tipe['Hilang'] + $rekap_tipe['Ditemukan'];

$rekap_status = [
    'Aktif'           => 0,
    'Cocok/Ditemukan' => 0,
    'Dikembalikan'    => 0,
    'Ditutup'         => 0,
];

$sql_status = "SELECT laporan_barang.status, COUNT(*) AS jumlah
               FROM laporan_barang
               WHERE (? = '' OR laporan_barang.tanggal >= ?)
                 AND (? = '' OR laporan_barang.tanggal <= ?)
                 AND (? = '' OR laporan_barang.lokasi = ?)
               GROUP BY laporan_barang.status";
$stmt_status = mysqli_prepare($koneksi, $sql_status);
mysqli_stmt_bind_param($stmt_status, "ssssss", $dari_tanggal, $dari_tanggal, $sampai_tanggal, $sampai_tanggal, $lokasi, $lokasi);
mysqli_stmt_execute($stmt_status);
$res_status = mysqli_stmt_get_result($stmt_status);
while ($row = mysqli_fetch_assoc($res_status)) {
    if (isset($rekap_status[$row['status']])) {
        $rekap_status[$row['status']] = (int) $row['jumlah'];
    }
}
mysqli_stmt_close($stmt_status);

$total_status = array_sum($rekap_status);

$sql_rincian = "SELECT laporan_barang.*, kategori_barang.nama_kategori, pelapor.nama AS nama_pelapor
                FROM laporan_barang
                JOIN kategori_barang ON laporan_barang.id_kategori = kategori_barang.id_kategori
                JOIN pelapor ON laporan_barang.id_pelapor = pelapor.id_pelapor
                WHERE (? = '' OR laporan_barang.tanggal >= ?)
                  AND (? = '' OR laporan_barang.tanggal <= ?)
                  AND (? = '' OR laporan_barang.lokasi = ?)
                ORDER BY laporan_barang.tanggal DESC, laporan_barang.id_laporan DESC";
$stmt_rincian = mysqli_prepare($koneksi, $sql_rincian);
mysqli_stmt_bind_param($stmt_rincian, "ssssss", $dari_tanggal, $dari_tanggal, $sampai_tanggal, $sampai_tanggal, $lokasi, $lokasi);
mysqli_stmt_execute($stmt_rincian);
$res_rincian   = mysqli_stmt_get_result($stmt_rincian);
$total_rincian = mysqli_num_rows($res_rincian);

$is_admin      = ($_SESSION['role'] === 'admin');
$query_ekspor  = http_build_query(array_filter([
    'dari_tanggal'   => $dari_tanggal,
    'sampai_tanggal' => $sampai_tanggal,
    'lokasi'         => $lokasi,
], function ($v) {
    return $v !== '';
}));
$suffix_ekspor = $query_ekspor !== '' ? '?' . $query_ekspor : '';

$judul_halaman = "Rekap Pelaporan";
require_once 'includes/header.php';
?>

<section class="<?php echo $kelas_banner; ?>">
    <div>
        <h2>Rekapitulasi Pelaporan Barang Hilang &amp; Temuan</h2>
        <p class="subjudul">
            Ringkasan jumlah laporan dan daftar data terfilter sesuai periode tanggal serta lokasi kampus.
        </p>
    </div>
    <a href="laporan.php" class="btn btn-banner-putih btn-kecil btn-pil">Buka Katalog Laporan &rarr;</a>
</section>

<section class="kartu">
    <div class="kartu-body">
        <form method="GET" action="rekap.php" class="baris-filter-rekap">
            <div>
                <label for="dari_tanggal" class="form-label">Dari Tanggal</label>
                <input type="date" id="dari_tanggal" name="dari_tanggal" class="form-input" value="<?php echo aman($dari_tanggal); ?>">
            </div>

            <div>
                <label for="sampai_tanggal" class="form-label">Sampai Tanggal</label>
                <input type="date" id="sampai_tanggal" name="sampai_tanggal" class="form-input" value="<?php echo aman($sampai_tanggal); ?>">
            </div>

            <div>
                <label for="lokasi" class="form-label">Lokasi Kampus</label>
                <select id="lokasi" name="lokasi" class="form-select">
                    <option value="">Semua Lokasi Kampus</option>
                    <?php while ($lok = mysqli_fetch_assoc($res_lokasi)): ?>
                        <option value="<?php echo aman($lok['lokasi']); ?>" <?php echo $lokasi === $lok['lokasi'] ? 'selected' : ''; ?>>
                            <?php echo aman($lok['lokasi']); ?>
                        </option>
                    <?php endwhile; ?>
                </select>
            </div>

            <div class="grup-tombol">
                <button type="submit" class="btn btn-utama">Tampilkan</button>
                <?php if ($dari_tanggal !== '' || $sampai_tanggal !== '' || $lokasi !== ''): ?>
                    <a href="rekap.php" class="btn btn-sekunder">Reset</a>
                <?php endif; ?>
            </div>
        </form>
    </div>
</section>

<div class="grid-2">
    <section class="kartu mb-0">
        <div class="kartu-header">
            <h3 class="kartu-judul">Tabel 1 — Rekap Hilang vs Ditemukan</h3>
        </div>
        <div class="tabel-responsif">
            <table class="tabel-data tabel-bergaris tabel-rekap">
                <thead>
                    <tr>
                        <th>Tipe Laporan</th>
                        <th>Jumlah</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td><?php echo badge_tipe('Hilang'); ?></td>
                        <td class="teks-tebal angka-tabular"><?php echo (int) $rekap_tipe['Hilang']; ?></td>
                    </tr>
                    <tr>
                        <td><?php echo badge_tipe('Ditemukan'); ?></td>
                        <td class="teks-tebal angka-tabular"><?php echo (int) $rekap_tipe['Ditemukan']; ?></td>
                    </tr>
                </tbody>
                <tfoot>
                    <tr>
                        <td>Total</td>
                        <td class="angka-tabular"><?php echo (int) $total_tipe; ?></td>
                    </tr>
                </tfoot>
            </table>
        </div>
    </section>

    <section class="kartu mb-0">
        <div class="kartu-header">
            <h3 class="kartu-judul">Tabel 2 — Rekap Status Penyelesaian</h3>
        </div>
        <div class="tabel-responsif">
            <table class="tabel-data tabel-bergaris tabel-rekap">
                <thead>
                    <tr>
                        <th>Status Laporan</th>
                        <th>Jumlah</th>
                    </tr>
                </thead>
                <tbody>
                    <?php foreach ($rekap_status as $nama_status => $jml): ?>
                        <tr>
                            <td><?php echo badge_status($nama_status); ?></td>
                            <td class="teks-tebal angka-tabular"><?php echo (int) $jml; ?></td>
                        </tr>
                    <?php endforeach; ?>
                </tbody>
                <tfoot>
                    <tr>
                        <td>Total</td>
                        <td class="angka-tabular"><?php echo (int) $total_status; ?></td>
                    </tr>
                </tfoot>
            </table>
        </div>
    </section>
</div>

<section class="kartu mb-0">
    <div class="kartu-header">
        <div class="grup-tombol">
            <h3 class="kartu-judul">Tabel 3 — Daftar Laporan Terfilter</h3>
            <span class="badge badge-aktif"><?php echo (int) $total_rincian; ?> Data</span>
        </div>
        <?php if ($is_admin): ?>
            <div class="grup-tombol tanpa-cetak">
                <a href="export_excel.php<?php echo aman($suffix_ekspor); ?>" class="btn btn-hijau btn-kecil btn-pil">Export Excel</a>
                <a href="export_pdf.php<?php echo aman($suffix_ekspor); ?>" target="_blank" rel="noopener" class="btn btn-merah-solid btn-kecil btn-pil">Export PDF</a>
            </div>
        <?php endif; ?>
    </div>
    <div class="tabel-responsif">
        <table class="tabel-data tabel-rincian-rekap">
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
                </tr>
            </thead>
            <tbody>
                <?php if ($total_rincian === 0): ?>
                    <tr>
                        <td colspan="8">
                            <div class="kotak-kosong">
                                <div class="ikon-kosong">
                                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                        <circle cx="11" cy="11" r="8"></circle>
                                        <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                                    </svg>
                                </div>
                                <h3>Data tidak ditemukan</h3>
                            </div>
                        </td>
                    </tr>
                <?php else: ?>
                    <?php
                    $no = 1;
                    while ($row = mysqli_fetch_assoc($res_rincian)):
                    ?>
                        <tr>
                            <td class="teks-redup"><?php echo $no++; ?></td>
                            <td class="tanpa-putus teks-kecil teks-redup"><?php echo aman(format_tanggal_indo($row['tanggal'])); ?></td>
                            <td><?php echo badge_tipe($row['tipe']); ?></td>
                            <td class="teks-tebal">
                                <a href="detail_laporan.php?id=<?php echo (int) $row['id_laporan']; ?>">
                                    <?php echo aman($row['nama_barang']); ?>
                                </a>
                            </td>
                            <td><?php echo aman($row['nama_kategori']); ?></td>
                            <td><?php echo aman($row['lokasi']); ?></td>
                            <td><?php echo aman($row['nama_pelapor']); ?></td>
                            <td><?php echo badge_status($row['status']); ?></td>
                        </tr>
                    <?php endwhile; ?>
                <?php endif; ?>
            </tbody>
            <tfoot>
                <tr>
                    <td colspan="7">Total Laporan Terfilter</td>
                    <td class="teks-kanan angka-tabular"><?php echo (int) $total_rincian; ?> Data</td>
                </tr>
            </tfoot>
        </table>
    </div>
</section>

<?php
mysqli_stmt_close($stmt_rincian);
require_once 'includes/footer.php';
?>