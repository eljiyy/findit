<?php
require_once 'koneksi.php';

header('Content-Type: application/json; charset=utf-8');

if (!isset($_SESSION['id_user'])) {
    http_response_code(401);
    echo json_encode([]);
    exit;
}

$q = isset($_GET['q']) ? trim($_GET['q']) : '';
if ($q === '') {
    echo json_encode([]);
    exit;
}

$is_admin = (isset($_SESSION['role']) && $_SESSION['role'] === 'admin');
$pola     = '%' . $q . '%';
$sql      = "SELECT laporan_barang.id_laporan, laporan_barang.nama_barang, laporan_barang.tipe,
                    laporan_barang.lokasi, laporan_barang.status, kategori_barang.nama_kategori
             FROM laporan_barang
             JOIN kategori_barang ON laporan_barang.id_kategori = kategori_barang.id_kategori
             JOIN pelapor ON laporan_barang.id_pelapor = pelapor.id_pelapor
             WHERE (? = 1 OR laporan_barang.status_verifikasi = 'Valid')
               AND (laporan_barang.nama_barang LIKE ?
                OR laporan_barang.lokasi LIKE ?
                OR laporan_barang.ciri LIKE ?
                OR laporan_barang.tipe LIKE ?
                OR laporan_barang.status LIKE ?
                OR kategori_barang.nama_kategori LIKE ?
                OR pelapor.nama LIKE ?)
             ORDER BY laporan_barang.tanggal DESC, laporan_barang.id_laporan DESC
             LIMIT 6";

$admin_flag = $is_admin ? 1 : 0;
$stmt       = mysqli_prepare($koneksi, $sql);
mysqli_stmt_bind_param($stmt, "isssssss", $admin_flag, $pola, $pola, $pola, $pola, $pola, $pola, $pola);
mysqli_stmt_execute($stmt);
$res = mysqli_stmt_get_result($stmt);

$hasil = [];
while ($baris = mysqli_fetch_assoc($res)) {
    $hasil[] = $baris;
}
mysqli_stmt_close($stmt);

echo json_encode($hasil);
?>