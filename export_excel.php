<?php
require_once 'koneksi.php';
wajib_admin();

$dari_tanggal   = isset($_GET['dari_tanggal']) ? trim($_GET['dari_tanggal']) : '';
$sampai_tanggal = isset($_GET['sampai_tanggal']) ? trim($_GET['sampai_tanggal']) : '';
$lokasi         = isset($_GET['lokasi']) ? trim($_GET['lokasi']) : '';
$tipe           = isset($_GET['tipe']) ? trim($_GET['tipe']) : '';
$status         = isset($_GET['status']) ? trim($_GET['status']) : '';
$q              = isset($_GET['q']) ? trim($_GET['q']) : '';
$id_kategori    = isset($_GET['id_kategori']) ? (int) $_GET['id_kategori'] : 0;

$daftar_status = ['Aktif', 'Cocok/Ditemukan', 'Dikembalikan', 'Ditutup'];
if ($dari_tanggal !== '' && !validasi_tanggal($dari_tanggal)) {
    $dari_tanggal = '';
}
if ($sampai_tanggal !== '' && !validasi_tanggal($sampai_tanggal)) {
    $sampai_tanggal = '';
}
if ($tipe !== 'Hilang' && $tipe !== 'Ditemukan') {
    $tipe = '';
}
if (!in_array($status, $daftar_status, true)) {
    $status = '';
}
if ($id_kategori < 0) {
    $id_kategori = 0;
}

if ($dari_tanggal !== '' && $sampai_tanggal !== '' && $dari_tanggal > $sampai_tanggal) {
    $_SESSION['gagal'] = "Ekspor Excel ditolak! Pilihan tanggal tidak valid: Tanggal mulai tidak boleh melebihi tanggal akhir.";
    $query_balik       = http_build_query([
        'dari_tanggal'   => $dari_tanggal,
        'sampai_tanggal' => $sampai_tanggal,
        'id_kategori'    => $id_kategori > 0 ? $id_kategori : '',
        'status'         => $status,
        'lokasi'         => $lokasi,
    ]);
    header("Location: rekap.php?" . $query_balik);
    exit;
}

$pola = '%' . $q . '%';
$sql  = "SELECT laporan_barang.*, kategori_barang.nama_kategori,
                pelapor.nama AS nama_pelapor, pelapor.nim AS nim_pelapor, pelapor.kontak AS kontak_pelapor
         FROM laporan_barang
         JOIN kategori_barang ON laporan_barang.id_kategori = kategori_barang.id_kategori
         JOIN pelapor ON laporan_barang.id_pelapor = pelapor.id_pelapor
         WHERE (? = '' OR laporan_barang.tanggal >= ?)
           AND (? = '' OR laporan_barang.tanggal <= ?)
           AND (? = '' OR laporan_barang.lokasi = ?)
           AND (? = '' OR laporan_barang.tipe = ?)
           AND (? = '' OR laporan_barang.status = ?)
           AND (? = 0  OR laporan_barang.id_kategori = ?)
           AND (? = '' OR laporan_barang.nama_barang LIKE ? OR laporan_barang.lokasi LIKE ? OR laporan_barang.ciri LIKE ? OR laporan_barang.tipe LIKE ? OR laporan_barang.status LIKE ? OR kategori_barang.nama_kategori LIKE ? OR pelapor.nama LIKE ?)
         ORDER BY laporan_barang.tanggal DESC, laporan_barang.id_laporan DESC";

$stmt = mysqli_prepare($koneksi, $sql);
mysqli_stmt_bind_param(
    $stmt,
    "ssssssssssiissssssss",
    $dari_tanggal,
    $dari_tanggal,
    $sampai_tanggal,
    $sampai_tanggal,
    $lokasi,
    $lokasi,
    $tipe,
    $tipe,
    $status,
    $status,
    $id_kategori,
    $id_kategori,
    $q,
    $pola,
    $pola,
    $pola,
    $pola,
    $pola,
    $pola,
    $pola
);
mysqli_stmt_execute($stmt);
$res = mysqli_stmt_get_result($stmt);

$daftar_data = [];
$ringkasan   = [
    'total'           => 0,
    'Hilang'          => 0,
    'Ditemukan'       => 0,
    'Aktif'           => 0,
    'Cocok/Ditemukan' => 0,
    'Dikembalikan'    => 0,
    'Ditutup'         => 0,
];

while ($row = mysqli_fetch_assoc($res)) {
    $daftar_data[] = $row;
    $ringkasan['total']++;
    if (isset($ringkasan[$row['tipe']])) {
        $ringkasan[$row['tipe']]++;
    }
    if (isset($ringkasan[$row['status']])) {
        $ringkasan[$row['status']]++;
    }
}
mysqli_stmt_close($stmt);

$info_filter = [];
if ($dari_tanggal !== '' || $sampai_tanggal !== '') {
    $info_filter[] = "Periode: " . ($dari_tanggal !== '' ? $dari_tanggal : 'Awal') . " s.d. " . ($sampai_tanggal !== '' ? $sampai_tanggal : 'Sekarang');
}
if ($lokasi !== '') {
    $info_filter[] = "Lokasi: " . $lokasi;
}
if ($tipe !== '') {
    $info_filter[] = "Tipe: " . $tipe;
}
if ($status !== '') {
    $info_filter[] = "Status: " . $status;
}
if ($q !== '') {
    $info_filter[] = "Kata Kunci: " . $q;
}
$teks_filter = count($info_filter) > 0 ? implode(" | ", $info_filter) : "Semua Data Laporan";

catat_notifikasi(
    $koneksi,
    $_SESSION['id_user'],
    'status',
    "Anda mengekspor berkas rekapitulasi laporan dalam format Microsoft Excel berisi " . $ringkasan['total'] . " data laporan terfilter.",
    "rekap.php",
    "Ekspor Rekap Excel (" . $ringkasan['total'] . " Data)"
);

header("Content-Type: application/vnd.ms-excel; charset=utf-8");
header("Content-Disposition: attachment; filename=Rekap_FindIt_Polibatam_" . date('Ymd') . ".xls");
header("Pragma: no-cache");
header("Expires: 0");

echo "\xEF\xBB\xBF";
?>
<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
<head>
    <meta charset="UTF-8">
    <style>
        body { font-family: Calibri, Arial, sans-serif; font-size: 11pt; color: #0F172A; }
        table { border-collapse: collapse; width: 100%; }
        th, td { border: 1px solid #CBD5E1; padding: 6px 8px; vertical-align: top; }
        .judul-tabel td { border: none; padding: 2px 0; }
        .thead-navy th { background-color: #0B1F4B; color: #FFFFFF; font-weight: bold; text-align: left; }
        .baris-zebra { background-color: #F8FAFC; }
        .ringkasan-judul { background-color: #EFF6FF; color: #0B1F4B; font-weight: bold; }
    </style>
</head>
<body>
    <table class="judul-tabel">
        <tr>
            <td colspan="11" style="font-size: 14pt; font-weight: bold; color: #0B1F4B;">
                FINDIT — POLITEKNIK NEGERI BATAM · REKAP LAPORAN TEMUAN &amp; KEHILANGAN BARANG
            </td>
        </tr>
        <tr>
            <td colspan="11" style="font-size: 10pt; color: #475569;">
                Dicetak oleh: <strong><?php echo aman($_SESSION['nama'] ?? 'Admin'); ?></strong> |
                Tanggal Cetak: <?php echo aman(date('d/m/Y H:i')); ?> WIB |
                Filter: <?php echo aman($teks_filter); ?>
            </td>
        </tr>
        <tr><td colspan="11" style="height: 8px;"></td></tr>
    </table>

    <table>
        <thead class="thead-navy">
            <tr>
                <th style="text-align: center;">No</th>
                <th>Tanggal</th>
                <th>Tipe</th>
                <th>Nama Barang</th>
                <th>Kategori</th>
                <th>Lokasi</th>
                <th>Ciri-Ciri</th>
                <th>Pelapor</th>
                <th>NIM</th>
                <th>Kontak</th>
                <th>Status</th>
            </tr>
        </thead>
        <tbody>
            <?php if (count($daftar_data) === 0): ?>
                <tr>
                    <td colspan="11" style="text-align: center; padding: 14px;">Data tidak ditemukan sesuai filter aktif.</td>
                </tr>
            <?php else: ?>
                <?php
                $no = 1;
                foreach ($daftar_data as $idx => $row):
                ?>
                    <tr class="<?php echo ($idx % 2 === 1) ? 'baris-zebra' : ''; ?>">
                        <td style="text-align: center;"><?php echo $no++; ?></td>
                        <td><?php echo aman(format_tanggal_indo($row['tanggal'])); ?></td>
                        <td><?php echo aman($row['tipe']); ?></td>
                        <td><?php echo aman($row['nama_barang']); ?></td>
                        <td><?php echo aman($row['nama_kategori']); ?></td>
                        <td><?php echo aman($row['lokasi']); ?></td>
                        <td><?php echo aman($row['ciri']); ?></td>
                        <td><?php echo aman($row['nama_pelapor']); ?></td>
                        <td style="mso-number-format:'\@';"><?php echo aman($row['nim_pelapor']); ?></td>
                        <td style="mso-number-format:'\@';"><?php echo aman($row['kontak_pelapor']); ?></td>
                        <td><?php echo aman($row['status']); ?></td>
                    </tr>
                <?php endforeach; ?>
            <?php endif; ?>
        </tbody>
    </table>

    <br>

    <table style="width: 480px;">
        <tr class="ringkasan-judul">
            <td colspan="2">Ringkasan Rekapitulasi Data</td>
        </tr>
        <tr>
            <td><strong>Total Laporan</strong></td>
            <td style="text-align: right;"><strong><?php echo (int) $ringkasan['total']; ?></strong></td>
        </tr>
        <tr>
            <td>Barang Hilang</td>
            <td style="text-align: right;"><?php echo (int) $ringkasan['Hilang']; ?></td>
        </tr>
        <tr>
            <td>Barang Ditemukan</td>
            <td style="text-align: right;"><?php echo (int) $ringkasan['Ditemukan']; ?></td>
        </tr>
        <tr>
            <td>Status: Aktif</td>
            <td style="text-align: right;"><?php echo (int) $ringkasan['Aktif']; ?></td>
        </tr>
        <tr>
            <td>Status: Cocok/Ditemukan</td>
            <td style="text-align: right;"><?php echo (int) $ringkasan['Cocok/Ditemukan']; ?></td>
        </tr>
        <tr>
            <td>Status: Dikembalikan</td>
            <td style="text-align: right;"><?php echo (int) $ringkasan['Dikembalikan']; ?></td>
        </tr>
        <tr>
            <td>Status: Ditutup</td>
            <td style="text-align: right;"><?php echo (int) $ringkasan['Ditutup']; ?></td>
        </tr>
    </table>

    <p style="font-size: 9pt; color: #64748B; margin-top: 12px;">
        FindIt Politeknik Negeri Batam &middot; Dibuat oleh Yusuf Fauzi &amp; Fitra Luqmanul Safa
    </p>
</body>
</html>
