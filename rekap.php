<?php
// ============================================================================
// FILE: rekap.php
// Fungsi: Halaman Rekapitulasi Pelaporan Sederhana (PRO-13).
//         Menampilkan 3 tabel ringkasan SQL (COUNT dan GROUP BY) sesuai
//         filter periode tanggal dan lokasi kampus.
// ============================================================================

require_once 'koneksi.php';
cek_login();

// 1. Ambil input filter dari URL ($_GET)
$dari_tanggal   = isset($_GET['dari_tanggal']) ? trim($_GET['dari_tanggal']) : '';
$sampai_tanggal = isset($_GET['sampai_tanggal']) ? trim($_GET['sampai_tanggal']) : '';
$lokasi         = isset($_GET['lokasi']) ? trim($_GET['lokasi']) : '';

// Ambil daftar lokasi unik untuk dropdown filter
$res_lokasi = mysqli_query($koneksi, "SELECT DISTINCT lokasi FROM laporan_barang ORDER BY lokasi ASC");

// 2. Susun syarat WHERE untuk memfilter ketiga tabel secara bersamaan
$where_sql = " WHERE 1=1";

if ($dari_tanggal !== '') {
    $dari_aman  = mysqli_real_escape_string($koneksi, $dari_tanggal);
    $where_sql .= " AND laporan_barang.tanggal >= '$dari_aman'";
}
if ($sampai_tanggal !== '') {
    $sampai_aman = mysqli_real_escape_string($koneksi, $sampai_tanggal);
    $where_sql  .= " AND laporan_barang.tanggal <= '$sampai_aman'";
}
if ($lokasi !== '') {
    $lokasi_aman = mysqli_real_escape_string($koneksi, $lokasi);
    $where_sql  .= " AND laporan_barang.lokasi = '$lokasi_aman'";
}

// ============================================================================
// TABEL 1: Query SQL COUNT & GROUP BY Berdasarkan TIPE (Hilang vs Ditemukan)
// ============================================================================
$rekap_tipe = [
    'Hilang'    => 0,
    'Ditemukan' => 0,
];

$sql_tipe = "SELECT laporan_barang.tipe, COUNT(*) AS jumlah
             FROM laporan_barang" . $where_sql . "
             GROUP BY laporan_barang.tipe";
$res_tipe = mysqli_query($koneksi, $sql_tipe);
while ($row = mysqli_fetch_assoc($res_tipe)) {
    $rekap_tipe[$row['tipe']] = (int) $row['jumlah'];
}

$total_tipe = $rekap_tipe['Hilang'] + $rekap_tipe['Ditemukan'];

// ============================================================================
// TABEL 2: Query SQL COUNT & GROUP BY Berdasarkan STATUS PENYELESAIAN
// ============================================================================
$rekap_status = [
    'Aktif'           => 0,
    'Cocok/Ditemukan' => 0,
    'Dikembalikan'    => 0,
    'Ditutup'         => 0,
];

$sql_status = "SELECT laporan_barang.status, COUNT(*) AS jumlah
               FROM laporan_barang" . $where_sql . "
               GROUP BY laporan_barang.status";
$res_status = mysqli_query($koneksi, $sql_status);
while ($row = mysqli_fetch_assoc($res_status)) {
    if (isset($rekap_status[$row['status']])) {
        $rekap_status[$row['status']] = (int) $row['jumlah'];
    }
}

$total_status = array_sum($rekap_status);

// ============================================================================
// TABEL 3: Query Daftar Laporan Terfilter Sesuai Periode & Lokasi
// ============================================================================
$sql_rincian = "SELECT laporan_barang.*, kategori_barang.nama_kategori, pelapor.nama AS nama_pelapor
                FROM laporan_barang
                JOIN kategori_barang ON laporan_barang.id_kategori = kategori_barang.id_kategori
                JOIN pelapor ON laporan_barang.id_pelapor = pelapor.id_pelapor"
                . $where_sql .
               " ORDER BY laporan_barang.tanggal DESC, laporan_barang.id_laporan DESC";
$res_rincian   = mysqli_query($koneksi, $sql_rincian);
$total_rincian = mysqli_num_rows($res_rincian);

$judul_halaman = "Rekap Pelaporan";
require_once 'includes/header.php';
?>

<div class="header-halaman">
    <div>
        <h2>Rekapitulasi Pelaporan Barang Hilang &amp; Temuan</h2>
        <p class="subjudul">
            Ringkasan jumlah laporan berdasarkan tipe, status penyelesaian, serta daftar laporan sesuai filter periode dan lokasi.
        </p>
    </div>
</div>

<!-- Form Filter Periode Tanggal & Lokasi -->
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

<!-- Baris Tabel 1 & Tabel 2 -->
<div class="grid-2">
    <section class="kartu mb-0">
        <div class="kartu-header">
            <h3 class="kartu-judul">Tabel 1 — Rekap Hilang vs Ditemukan</h3>
        </div>
        <div class="tabel-responsif">
            <table class="tabel-data tabel-bergaris">
                <thead>
                    <tr>
                        <th>Tipe Laporan</th>
                        <th class="teks-kanan" style="width: 150px;">Jumlah Laporan</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td><?php echo badge_tipe('Hilang'); ?> &nbsp;Barang Hilang</td>
                        <td class="teks-kanan teks-tebal"><?php echo (int) $rekap_tipe['Hilang']; ?></td>
                    </tr>
                    <tr>
                        <td><?php echo badge_tipe('Ditemukan'); ?> &nbsp;Barang Ditemukan</td>
                        <td class="teks-kanan teks-tebal"><?php echo (int) $rekap_tipe['Ditemukan']; ?></td>
                    </tr>
                </tbody>
                <tfoot>
                    <tr>
                        <th>Total Keseluruhan</th>
                        <th class="teks-kanan"><?php echo (int) $total_tipe; ?></th>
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
            <table class="tabel-data tabel-bergaris">
                <thead>
                    <tr>
                        <th>Status Laporan</th>
                        <th class="teks-kanan" style="width: 150px;">Jumlah Laporan</th>
                    </tr>
                </thead>
                <tbody>
                    <?php foreach ($rekap_status as $nama_status => $jml): ?>
                        <tr>
                            <td><?php echo badge_status($nama_status); ?></td>
                            <td class="teks-kanan teks-tebal"><?php echo (int) $jml; ?></td>
                        </tr>
                    <?php endforeach; ?>
                </tbody>
                <tfoot>
                    <tr>
                        <th>Total</th>
                        <th class="teks-kanan"><?php echo (int) $total_status; ?></th>
                    </tr>
                </tfoot>
            </table>
        </div>
    </section>
</div>

<!-- TABEL 3: Daftar Laporan Terfilter -->
<section class="kartu">
    <div class="kartu-header">
        <h3 class="kartu-judul">Tabel 3 — Daftar Laporan Terfilter</h3>
        <span class="badge badge-aktif"><?php echo (int) $total_rincian; ?> Data</span>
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
                </tr>
            </thead>
            <tbody>
                <?php if ($total_rincian === 0): ?>
                    <tr>
                        <td colspan="8" class="teks-tengah teks-redup teks-tebal">Data tidak ditemukan</td>
                    </tr>
                <?php else: ?>
                    <?php
                    $no = 1;
                    while ($row = mysqli_fetch_assoc($res_rincian)):
                    ?>
                        <tr>
                            <td><?php echo $no++; ?></td>
                            <td class="tanpa-putus teks-kecil"><?php echo aman(format_tanggal_indo($row['tanggal'])); ?></td>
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
                    <th colspan="7">Total Laporan Terfilter</th>
                    <th><?php echo (int) $total_rincian; ?> Data</th>
                </tr>
            </tfoot>
        </table>
    </div>
</section>

<?php require_once 'includes/footer.php'; ?>
