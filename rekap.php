<?php
require_once 'koneksi.php';
wajib_admin();

$periode        = isset($_GET['periode']) ? trim($_GET['periode']) : '';
$dari_tanggal   = isset($_GET['dari_tanggal']) ? trim($_GET['dari_tanggal']) : '';
$sampai_tanggal = isset($_GET['sampai_tanggal']) ? trim($_GET['sampai_tanggal']) : '';
$id_kategori    = isset($_GET['id_kategori']) ? (int) $_GET['id_kategori'] : 0;
$status         = isset($_GET['status']) ? trim($_GET['status']) : '';
$lokasi         = isset($_GET['lokasi']) ? trim($_GET['lokasi']) : '';

$daftar_status  = ['Aktif', 'Cocok/Ditemukan', 'Dikembalikan', 'Ditutup'];
$daftar_periode = ['7', '30', '90'];

if (!in_array($periode, $daftar_periode, true)) {
    $periode = '';
}
if ($periode !== '') {
    $hari_mundur    = (int) $periode - 1;
    $dari_tanggal   = date('Y-m-d', strtotime("-{$hari_mundur} days"));
    $sampai_tanggal = date('Y-m-d');
}

if ($dari_tanggal !== '' && !validasi_tanggal($dari_tanggal)) {
    $dari_tanggal = '';
}
if ($sampai_tanggal !== '' && !validasi_tanggal($sampai_tanggal)) {
    $sampai_tanggal = '';
}
if ($id_kategori < 0) {
    $id_kategori = 0;
}
if (!in_array($status, $daftar_status, true)) {
    $status = '';
}

$error_tanggal = "";
if ($dari_tanggal !== '' && $sampai_tanggal !== '' && $dari_tanggal > $sampai_tanggal) {
    $error_tanggal = "Pilihan tanggal tidak valid: Tanggal mulai (" . format_tanggal_indo($dari_tanggal) . ") tidak boleh melebihi tanggal akhir (" . format_tanggal_indo($sampai_tanggal) . ").";
}

$res_kategori = mysqli_query($koneksi, "SELECT * FROM kategori_barang ORDER BY nama_kategori ASC");
$res_lokasi   = mysqli_query($koneksi, "SELECT DISTINCT lokasi FROM laporan_barang ORDER BY lokasi ASC");

$rekap_tipe = [
    'Hilang'    => 0,
    'Ditemukan' => 0,
];
$rekap_status = [
    'Aktif'           => 0,
    'Cocok/Ditemukan' => 0,
    'Dikembalikan'    => 0,
    'Ditutup'         => 0,
];
$rekap_kategori = [];
$rekap_lokasi   = [];
$daftar_rincian = [];
$total_tipe     = 0;
$total_status   = 0;
$total_kategori = 0;
$total_lokasi   = 0;
$total_rincian  = 0;
$pg_rekap       = hitung_pagination(0, 1, 15);

// hentikan seluruh query rekap apabila rentang tanggal tidak valid
if ($error_tanggal === '') {
    $sql_tipe = "SELECT laporan_barang.tipe, COUNT(*) AS jumlah
                 FROM laporan_barang
                 WHERE (? = '' OR laporan_barang.tanggal >= ?)
                   AND (? = '' OR laporan_barang.tanggal <= ?)
                   AND (? = 0  OR laporan_barang.id_kategori = ?)
                   AND (? = '' OR laporan_barang.status = ?)
                   AND (? = '' OR laporan_barang.lokasi = ?)
                 GROUP BY laporan_barang.tipe";
    $stmt_tipe = mysqli_prepare($koneksi, $sql_tipe);
    mysqli_stmt_bind_param($stmt_tipe, "ssssiissss", $dari_tanggal, $dari_tanggal, $sampai_tanggal, $sampai_tanggal, $id_kategori, $id_kategori, $status, $status, $lokasi, $lokasi);
    mysqli_stmt_execute($stmt_tipe);
    $res_tipe = mysqli_stmt_get_result($stmt_tipe);
    while ($row = mysqli_fetch_assoc($res_tipe)) {
        if (isset($rekap_tipe[$row['tipe']])) {
            $rekap_tipe[$row['tipe']] = (int) $row['jumlah'];
        }
    }
    mysqli_stmt_close($stmt_tipe);
    $total_tipe = $rekap_tipe['Hilang'] + $rekap_tipe['Ditemukan'];

    $sql_status = "SELECT laporan_barang.status, COUNT(*) AS jumlah
                   FROM laporan_barang
                   WHERE (? = '' OR laporan_barang.tanggal >= ?)
                     AND (? = '' OR laporan_barang.tanggal <= ?)
                     AND (? = 0  OR laporan_barang.id_kategori = ?)
                     AND (? = '' OR laporan_barang.status = ?)
                     AND (? = '' OR laporan_barang.lokasi = ?)
                   GROUP BY laporan_barang.status";
    $stmt_status = mysqli_prepare($koneksi, $sql_status);
    mysqli_stmt_bind_param($stmt_status, "ssssiissss", $dari_tanggal, $dari_tanggal, $sampai_tanggal, $sampai_tanggal, $id_kategori, $id_kategori, $status, $status, $lokasi, $lokasi);
    mysqli_stmt_execute($stmt_status);
    $res_status = mysqli_stmt_get_result($stmt_status);
    while ($row = mysqli_fetch_assoc($res_status)) {
        if (isset($rekap_status[$row['status']])) {
            $rekap_status[$row['status']] = (int) $row['jumlah'];
        }
    }
    mysqli_stmt_close($stmt_status);
    $total_status = array_sum($rekap_status);

    $sql_kat = "SELECT kategori_barang.nama_kategori, COUNT(*) AS jumlah
                FROM laporan_barang
                JOIN kategori_barang ON laporan_barang.id_kategori = kategori_barang.id_kategori
                WHERE (? = '' OR laporan_barang.tanggal >= ?)
                  AND (? = '' OR laporan_barang.tanggal <= ?)
                  AND (? = 0  OR laporan_barang.id_kategori = ?)
                  AND (? = '' OR laporan_barang.status = ?)
                  AND (? = '' OR laporan_barang.lokasi = ?)
                GROUP BY kategori_barang.id_kategori, kategori_barang.nama_kategori
                ORDER BY jumlah DESC, kategori_barang.nama_kategori ASC";
    $stmt_kat = mysqli_prepare($koneksi, $sql_kat);
    mysqli_stmt_bind_param($stmt_kat, "ssssiissss", $dari_tanggal, $dari_tanggal, $sampai_tanggal, $sampai_tanggal, $id_kategori, $id_kategori, $status, $status, $lokasi, $lokasi);
    mysqli_stmt_execute($stmt_kat);
    $res_kat_rekap = mysqli_stmt_get_result($stmt_kat);
    while ($row = mysqli_fetch_assoc($res_kat_rekap)) {
        $rekap_kategori[] = $row;
        $total_kategori  += (int) $row['jumlah'];
    }
    mysqli_stmt_close($stmt_kat);

    $sql_lok = "SELECT laporan_barang.lokasi, COUNT(*) AS jumlah
                FROM laporan_barang
                WHERE (? = '' OR laporan_barang.tanggal >= ?)
                  AND (? = '' OR laporan_barang.tanggal <= ?)
                  AND (? = 0  OR laporan_barang.id_kategori = ?)
                  AND (? = '' OR laporan_barang.status = ?)
                  AND (? = '' OR laporan_barang.lokasi = ?)
                GROUP BY laporan_barang.lokasi
                ORDER BY jumlah DESC, laporan_barang.lokasi ASC";
    $stmt_lok = mysqli_prepare($koneksi, $sql_lok);
    mysqli_stmt_bind_param($stmt_lok, "ssssiissss", $dari_tanggal, $dari_tanggal, $sampai_tanggal, $sampai_tanggal, $id_kategori, $id_kategori, $status, $status, $lokasi, $lokasi);
    mysqli_stmt_execute($stmt_lok);
    $res_lok_rekap = mysqli_stmt_get_result($stmt_lok);
    while ($row = mysqli_fetch_assoc($res_lok_rekap)) {
        $rekap_lokasi[] = $row;
        $total_lokasi  += (int) $row['jumlah'];
    }
    mysqli_stmt_close($stmt_lok);

    $sql_where_rincian = "FROM laporan_barang
                          JOIN kategori_barang ON laporan_barang.id_kategori = kategori_barang.id_kategori
                          JOIN pelapor ON laporan_barang.id_pelapor = pelapor.id_pelapor
                          WHERE (? = '' OR laporan_barang.tanggal >= ?)
                            AND (? = '' OR laporan_barang.tanggal <= ?)
                            AND (? = 0  OR laporan_barang.id_kategori = ?)
                            AND (? = '' OR laporan_barang.status = ?)
                            AND (? = '' OR laporan_barang.lokasi = ?)";
    $stmt_cnt_rincian  = mysqli_prepare($koneksi, "SELECT COUNT(*) AS total " . $sql_where_rincian);
    mysqli_stmt_bind_param($stmt_cnt_rincian, "ssssiissss", $dari_tanggal, $dari_tanggal, $sampai_tanggal, $sampai_tanggal, $id_kategori, $id_kategori, $status, $status, $lokasi, $lokasi);
    mysqli_stmt_execute($stmt_cnt_rincian);
    $total_rincian = (int) (mysqli_fetch_assoc(mysqli_stmt_get_result($stmt_cnt_rincian))['total'] ?? 0);
    mysqli_stmt_close($stmt_cnt_rincian);

    $pg_rekap     = hitung_pagination($total_rincian, $_GET['page'] ?? 1, 15);
    $batas_rekap  = $pg_rekap['per_halaman'];
    $offset_rekap = $pg_rekap['offset'];

    $sql_rincian = "SELECT laporan_barang.*, kategori_barang.nama_kategori, pelapor.nama AS nama_pelapor
                    " . $sql_where_rincian . "
                    ORDER BY laporan_barang.tanggal DESC, laporan_barang.id_laporan DESC
                    LIMIT ? OFFSET ?";
    $stmt_rincian = mysqli_prepare($koneksi, $sql_rincian);
    mysqli_stmt_bind_param($stmt_rincian, "ssssiissssii", $dari_tanggal, $dari_tanggal, $sampai_tanggal, $sampai_tanggal, $id_kategori, $id_kategori, $status, $status, $lokasi, $lokasi, $batas_rekap, $offset_rekap);
    mysqli_stmt_execute($stmt_rincian);
    $res_rincian = mysqli_stmt_get_result($stmt_rincian);
    while ($row = mysqli_fetch_assoc($res_rincian)) {
        $daftar_rincian[] = $row;
    }
    mysqli_stmt_close($stmt_rincian);
}

$is_admin     = ($_SESSION['role'] === 'admin');
$query_ekspor = http_build_query(array_filter([
    'dari_tanggal'   => $dari_tanggal,
    'sampai_tanggal' => $sampai_tanggal,
    'id_kategori'    => $id_kategori > 0 ? $id_kategori : '',
    'status'         => $status,
    'lokasi'         => $lokasi,
], function ($v) {
    return $v !== '';
}));
$suffix_ekspor = $query_ekspor !== '' ? '?' . $query_ekspor : '';

$query_periode_dasar = http_build_query(array_filter([
    'id_kategori' => $id_kategori > 0 ? $id_kategori : '',
    'status'      => $status,
    'lokasi'      => $lokasi,
], function ($v) {
    return $v !== '';
}));
$awalan_periode = $query_periode_dasar !== '' ? $query_periode_dasar . '&' : '';

$judul_halaman = "Rekap Pelaporan";
require_once 'includes/header.php';
?>

<section class="<?php echo $kelas_banner; ?>">
    <div>
        <h2>Rekapitulasi Pelaporan Barang Hilang &amp; Temuan</h2>
        <p class="subjudul">
            Ringkasan jumlah laporan per periode, kategori, status, dan lokasi kampus Politeknik Negeri Batam.
        </p>
    </div>
    <a href="laporan.php" class="btn btn-banner-putih btn-kecil btn-pil">Buka Katalog Laporan &rarr;</a>
</section>

<section class="kartu">
    <div class="kartu-body">
        <div class="baris-chip-cepat mt-0 mb-3">
            <span class="chip-label">Periode Cepat:</span>
            <a href="rekap.php<?php echo $query_periode_dasar !== '' ? '?' . aman($query_periode_dasar) : ''; ?>" class="chip-cepat <?php echo ($periode === '' && $dari_tanggal === '' && $sampai_tanggal === '') ? 'aktif' : ''; ?>">Semua Periode</a>
            <a href="rekap.php?<?php echo aman($awalan_periode); ?>periode=7" class="chip-cepat <?php echo $periode === '7' ? 'aktif' : ''; ?>">7 Hari Terakhir</a>
            <a href="rekap.php?<?php echo aman($awalan_periode); ?>periode=30" class="chip-cepat <?php echo $periode === '30' ? 'aktif' : ''; ?>">30 Hari Terakhir</a>
            <a href="rekap.php?<?php echo aman($awalan_periode); ?>periode=90" class="chip-cepat <?php echo $periode === '90' ? 'aktif' : ''; ?>">90 Hari Terakhir</a>
        </div>

        <form method="GET" action="rekap.php">
            <div class="baris-filter-rekap-5">
                <div>
                    <label for="dari_tanggal" class="form-label">Tanggal Mulai</label>
                    <input type="date" id="dari_tanggal" name="dari_tanggal" class="form-input" value="<?php echo aman($dari_tanggal); ?>">
                </div>

                <div>
                    <label for="sampai_tanggal" class="form-label">Tanggal Akhir</label>
                    <input type="date" id="sampai_tanggal" name="sampai_tanggal" class="form-input" value="<?php echo aman($sampai_tanggal); ?>">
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
            </div>

            <div class="baris-aksi-filter">
                <button type="submit" class="btn btn-utama">Tampilkan Rekap</button>
                <?php if ($dari_tanggal !== '' || $sampai_tanggal !== '' || $id_kategori > 0 || $status !== '' || $lokasi !== ''): ?>
                    <a href="rekap.php" class="btn btn-sekunder">Reset Filter</a>
                <?php endif; ?>
            </div>
        </form>
    </div>
</section>

<?php if ($error_tanggal !== ''): ?>
    <div class="alert alert-gagal mb-0">
        <div><strong>Kesalahan Filter Tanggal:</strong> <?php echo aman($error_tanggal); ?> Perbaiki tanggal mulai/akhir untuk menampilkan rekapitulasi dan mengaktifkan Export Excel/PDF.</div>
    </div>
<?php else: ?>
    <?php
    $kasus_aktif   = (int) $rekap_status['Aktif'] + (int) $rekap_status['Cocok/Ditemukan'];
    $kasus_selesai = (int) $rekap_status['Dikembalikan'] + (int) $rekap_status['Ditutup'];
    ?>
    <section class="grid-4">
        <div class="kartu-statistik atas-merah">
            <div>
                <div class="statistik-label">Total Barang Hilang</div>
                <div class="statistik-angka merah"><?php echo (int) $rekap_tipe['Hilang']; ?></div>
                <div class="teks-kecil teks-redup">Laporan kehilangan</div>
            </div>
            <div class="statistik-ikon ikon-merah">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <circle cx="12" cy="12" r="10"></circle>
                    <line x1="12" y1="8" x2="12" y2="12"></line>
                    <line x1="12" y1="16" x2="12.01" y2="16"></line>
                </svg>
            </div>
        </div>

        <div class="kartu-statistik atas-hijau">
            <div>
                <div class="statistik-label">Total Barang Ditemukan</div>
                <div class="statistik-angka hijau"><?php echo (int) $rekap_tipe['Ditemukan']; ?></div>
                <div class="teks-kecil teks-redup">Laporan temuan kampus</div>
            </div>
            <div class="statistik-ikon ikon-hijau">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path>
                    <polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline>
                    <line x1="12" y1="22.08" x2="12" y2="12"></line>
                </svg>
            </div>
        </div>

        <div class="kartu-statistik atas-amber">
            <div>
                <div class="statistik-label">Kasus Aktif</div>
                <div class="statistik-angka amber"><?php echo $kasus_aktif; ?></div>
                <div class="teks-kecil teks-redup">Aktif + Cocok/Ditemukan</div>
            </div>
            <div class="statistik-ikon ikon-amber">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <circle cx="12" cy="12" r="10"></circle>
                    <polyline points="12 6 12 12 16 14"></polyline>
                </svg>
            </div>
        </div>

        <div class="kartu-statistik atas-biru">
            <div>
                <div class="statistik-label">Kasus Selesai</div>
                <div class="statistik-angka"><?php echo $kasus_selesai; ?></div>
                <div class="teks-kecil teks-redup">Dikembalikan + Ditutup</div>
            </div>
            <div class="statistik-ikon ikon-biru">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
                    <polyline points="22 4 12 14.01 9 11.01"></polyline>
                </svg>
            </div>
        </div>
    </section>

    <div class="grid-2 mb-3">
        <section id="tabelRincianRekap" class="kartu mb-0">
            <div class="kartu-header">
                <h3 class="kartu-judul">Tabel 1 &mdash; Rekap Hilang vs Ditemukan</h3>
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

        <section id="tabelRincianRekap" class="kartu mb-0">
            <div class="kartu-header">
                <h3 class="kartu-judul">Tabel 2 &mdash; Rekap Status Penyelesaian</h3>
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

    <div class="grid-2 mb-3">
        <section id="tabelRincianRekap" class="kartu mb-0">
            <div class="kartu-header">
                <h3 class="kartu-judul">Tabel 3 &mdash; Rekap per Kategori Barang</h3>
            </div>
            <div class="tabel-responsif">
                <table class="tabel-data tabel-bergaris tabel-rekap">
                    <thead>
                        <tr>
                            <th>Kategori Barang</th>
                            <th>Jumlah</th>
                        </tr>
                    </thead>
                    <tbody>
                        <?php if (count($rekap_kategori) === 0): ?>
                            <tr>
                                <td colspan="2" class="teks-redup">Belum ada data pada periode/filter ini.</td>
                            </tr>
                        <?php else: ?>
                            <?php foreach ($rekap_kategori as $rk): ?>
                                <tr>
                                    <td class="teks-tebal"><?php echo aman($rk['nama_kategori']); ?></td>
                                    <td class="teks-tebal angka-tabular"><?php echo (int) $rk['jumlah']; ?></td>
                                </tr>
                            <?php endforeach; ?>
                        <?php endif; ?>
                    </tbody>
                    <tfoot>
                        <tr>
                            <td>Total</td>
                            <td class="angka-tabular"><?php echo (int) $total_kategori; ?></td>
                        </tr>
                    </tfoot>
                </table>
            </div>
        </section>

        <section id="tabelRincianRekap" class="kartu mb-0">
            <div class="kartu-header">
                <h3 class="kartu-judul">Tabel 4 &mdash; Rekap per Lokasi Kampus</h3>
            </div>
            <div class="tabel-responsif">
                <table class="tabel-data tabel-bergaris tabel-rekap">
                    <thead>
                        <tr>
                            <th>Lokasi Kampus</th>
                            <th>Jumlah</th>
                        </tr>
                    </thead>
                    <tbody>
                        <?php if (count($rekap_lokasi) === 0): ?>
                            <tr>
                                <td colspan="2" class="teks-redup">Belum ada data pada periode/filter ini.</td>
                            </tr>
                        <?php else: ?>
                            <?php foreach ($rekap_lokasi as $rl): ?>
                                <tr>
                                    <td class="teks-tebal"><?php echo aman($rl['lokasi']); ?></td>
                                    <td class="teks-tebal angka-tabular"><?php echo (int) $rl['jumlah']; ?></td>
                                </tr>
                            <?php endforeach; ?>
                        <?php endif; ?>
                    </tbody>
                    <tfoot>
                        <tr>
                            <td>Total</td>
                            <td class="angka-tabular"><?php echo (int) $total_lokasi; ?></td>
                        </tr>
                    </tfoot>
                </table>
            </div>
        </section>
    </div>

    <section id="tabelRincianRekap" class="kartu mb-0">
        <div class="kartu-header">
            <div class="grup-tombol">
                <h3 class="kartu-judul">Tabel 5 &mdash; Daftar Laporan Terfilter</h3>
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
                                    <h3>Data tidak ditemukan</h3>
                                    <p class="teks-redup teks-kecil mb-0">Tidak ada laporan barang yang cocok dengan periode atau filter terpilih.</p>
                                </div>
                            </td>
                        </tr>
                    <?php else: ?>
                        <?php
                        $no = $pg_rekap['offset'] + 1;
                        foreach ($daftar_rincian as $row):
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
                        <?php endforeach; ?>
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

        <?php
        echo render_pagination(
            $pg_rekap,
            'rekap.php',
            [
                'periode'        => $periode,
                'dari_tanggal'   => $periode === '' ? $dari_tanggal : '',
                'sampai_tanggal' => $periode === '' ? $sampai_tanggal : '',
                'id_kategori'    => $id_kategori > 0 ? $id_kategori : '',
                'status'         => $status,
                'lokasi'         => $lokasi,
            ],
            'laporan',
            'tabelRincianRekap'
        );
        ?>
    </section>
<?php endif; ?>

<?php require_once 'includes/footer.php'; ?>
