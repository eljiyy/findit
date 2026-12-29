<?php
require_once 'koneksi.php';
wajib_admin();

if (!is_file('fpdf/fpdf.php')) {
    $_SESSION['gagal'] = "Library FPDF belum tersedia di fpdf/fpdf.php. Letakkan folder fpdf terlebih dahulu untuk menggunakan Export PDF.";
    header("Location: rekap.php");
    exit;
}

date_default_timezone_set('Asia/Jakarta');
require('fpdf/fpdf.php');

function teks_pdf($teks)
{
    $bersih = preg_replace('/\s+/', ' ', trim((string) ($teks ?? '')));
    if (function_exists('iconv')) {
        $hasil = @iconv('UTF-8', 'windows-1252//TRANSLIT//IGNORE', $bersih);
        if ($hasil !== false) {
            return $hasil;
        }
    }
    return $bersih;
}

function potong_teks_pdf($teks, $maks_karakter = 30, $pdf = null, $maks_lebar = 0)
{
    $bersih = preg_replace('/\s+/', ' ', trim((string) ($teks ?? '')));
    if ($bersih === '') {
        return '-';
    }

    if (function_exists('mb_strimwidth')) {
        $bersih = mb_strimwidth($bersih, 0, $maks_karakter, '...', 'UTF-8');
    } elseif (strlen($bersih) > $maks_karakter) {
        $bersih = substr($bersih, 0, max(1, $maks_karakter - 3)) . '...';
    }

    $hasil = teks_pdf($bersih);

    // jaga agar teks huruf kapital tidak melebihi batas lebar sel tabel
    if ($pdf !== null && $maks_lebar > 0) {
        while ($pdf->GetStringWidth($hasil) > $maks_lebar && strlen($hasil) > 4) {
            $hasil = substr($hasil, 0, -4) . '...';
        }
    }

    return $hasil;
}

function format_tanggal_pdf($tanggal)
{
    if (empty($tanggal) || $tanggal === '0000-00-00') {
        return '-';
    }
    $timestamp = strtotime(substr((string) $tanggal, 0, 10));
    return $timestamp ? date('d/m/Y', $timestamp) : (string) $tanggal;
}

class PDF extends FPDF
{
    public $info_cetak          = '';
    public $tampil_header_tabel = false;

    public function Header()
    {
        $this->SetFont('Arial', 'B', 13);
        $this->SetTextColor(11, 31, 75);
        $this->Cell(190, 6, teks_pdf('FindIt — Politeknik Negeri Batam'), 0, 1, 'L');

        $this->SetFont('Arial', '', 9.5);
        $this->SetTextColor(71, 85, 105);
        $this->Cell(190, 5, teks_pdf('Rekapitulasi Laporan Barang Hilang & Ditemukan'), 0, 1, 'L');

        $this->SetFont('Arial', '', 8);
        $this->Cell(190, 4.5, potong_teks_pdf($this->info_cetak, 120, $this, 188), 0, 1, 'L');

        $this->SetDrawColor(11, 31, 75);
        $this->SetLineWidth(0.4);
        $y_garis = $this->GetY() + 2;
        $this->Line(10, $y_garis, 200, $y_garis);
        $this->SetY($y_garis + 4);

        // ulang header kolom tabel otomatis jika data berlanjut ke halaman berikutnya
        if ($this->tampil_header_tabel && $this->PageNo() > 1) {
            $this->CetakHeaderTabel();
        }
    }

    public function CetakHeaderTabel()
    {
        $kolom = [
            ['No', 8, 'C'],
            ['Tanggal', 22, 'C'],
            ['Tipe', 20, 'C'],
            ['Nama Barang', 44, 'L'],
            ['Lokasi', 30, 'L'],
            ['Pelapor & Kontak', 42, 'L'],
            ['Status', 24, 'C'],
        ];

        $this->SetFillColor(11, 31, 75);
        $this->SetDrawColor(11, 31, 75);
        $this->SetTextColor(255, 255, 255);
        $this->SetFont('Arial', 'B', 8.5);
        $this->SetLineWidth(0.25);

        foreach ($kolom as $idx => $item) {
            $ln = ($idx === count($kolom) - 1) ? 1 : 0;
            $this->Cell($item[1], 8, teks_pdf($item[0]), 1, $ln, $item[2], true);
        }
    }

    public function Footer()
    {
        $this->SetY(-13);
        $this->SetDrawColor(203, 213, 225);
        $this->SetLineWidth(0.25);
        $this->Line(10, $this->GetY(), 200, $this->GetY());

        $this->SetFont('Arial', 'I', 8);
        $this->SetTextColor(100, 116, 139);
        $this->Cell(140, 6, teks_pdf('FindIt Politeknik Negeri Batam · Dibuat oleh Yusuf Fauzi & Fitra Luqmanul Safa'), 0, 0, 'L');
        $this->Cell(50, 6, teks_pdf('Halaman ' . $this->PageNo() . ' dari {nb}'), 0, 0, 'R');
    }
}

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
    $_SESSION['gagal'] = "Ekspor PDF ditolak! Pilihan tanggal tidak valid: Tanggal mulai tidak boleh melebihi tanggal akhir.";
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
                pelapor.nama AS nama_pelapor, pelapor.kontak AS kontak_pelapor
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
    $info_filter[] = ($dari_tanggal !== '' ? format_tanggal_pdf($dari_tanggal) : 'Awal') . ' s.d. ' . ($sampai_tanggal !== '' ? format_tanggal_pdf($sampai_tanggal) : 'Sekarang');
}
if ($lokasi !== '') {
    $info_filter[] = 'Lokasi: ' . $lokasi;
}
if ($tipe !== '') {
    $info_filter[] = 'Tipe: ' . $tipe;
}
if ($status !== '') {
    $info_filter[] = 'Status: ' . $status;
}
if ($q !== '') {
    $info_filter[] = 'Cari: ' . $q;
}
$teks_filter = count($info_filter) > 0 ? implode(', ', $info_filter) : 'Semua Data';

catat_notifikasi(
    $koneksi,
    $_SESSION['id_user'],
    'status',
    "Anda mencetak atau mengekspor rekapitulasi laporan ke format PDF ringkas sebanyak " . $ringkasan['total'] . " data laporan.",
    "rekap.php",
    "Ekspor Rekap PDF (" . $ringkasan['total'] . " Data)"
);

$pdf             = new PDF('P', 'mm', 'A4');
$pdf->info_cetak = 'Dicetak: ' . date('d/m/Y H:i') . ' WIB  |  Petugas: ' . ($_SESSION['nama'] ?? 'Admin') . '  |  Filter: ' . $teks_filter;
$pdf->AliasNbPages();
$pdf->SetMargins(10, 10, 10);
$pdf->SetAutoPageBreak(true, 16);
$pdf->AddPage();

// strip ringkasan 1 baris
$teks_ringkasan = sprintf(
    'Total: %d   |   Hilang: %d   |   Ditemukan: %d   |   Aktif: %d   |   Cocok: %d   |   Dikembalikan: %d   |   Ditutup: %d',
    $ringkasan['total'],
    $ringkasan['Hilang'],
    $ringkasan['Ditemukan'],
    $ringkasan['Aktif'],
    $ringkasan['Cocok/Ditemukan'],
    $ringkasan['Dikembalikan'],
    $ringkasan['Ditutup']
);
$pdf->SetFillColor(241, 245, 249);
$pdf->SetDrawColor(203, 213, 225);
$pdf->SetLineWidth(0.25);
$pdf->SetFont('Arial', 'B', 8);
$pdf->SetTextColor(15, 23, 42);
$pdf->Cell(190, 8, teks_pdf($teks_ringkasan), 1, 1, 'C', true);
$pdf->Ln(3);

$pdf->CetakHeaderTabel();
$pdf->tampil_header_tabel = true;

$pdf->SetDrawColor(203, 213, 225);
$pdf->SetLineWidth(0.2);

if (count($daftar_data) === 0) {
    $pdf->SetFillColor(248, 250, 252);
    $pdf->SetFont('Arial', 'I', 8.5);
    $pdf->SetTextColor(71, 85, 105);
    $pdf->Cell(190, 10, teks_pdf('Data laporan tidak ditemukan sesuai filter aktif.'), 1, 1, 'C', true);
} else {
    foreach ($daftar_data as $idx => $row) {
        $latar = ($idx % 2 === 1);
        $pdf->SetFillColor(248, 250, 252);
        $pdf->SetTextColor(15, 23, 42);
        $pdf->SetFont('Arial', '', 8);

        $tanggal_txt = format_tanggal_pdf($row['tanggal'] ?? '');
        $tipe_txt    = potong_teks_pdf($row['tipe'] ?? '-', 12, $pdf, 18);
        $barang_txt  = potong_teks_pdf($row['nama_barang'] ?? '-', 28, $pdf, 42);
        $lokasi_txt  = potong_teks_pdf($row['lokasi'] ?? '-', 19, $pdf, 28);
        $pelapor_raw = trim(($row['nama_pelapor'] ?? '-') . ' - ' . ($row['kontak_pelapor'] ?? '-'));
        $pelapor_txt = potong_teks_pdf($pelapor_raw, 27, $pdf, 40);
        $status_txt  = teks_pdf($row['status'] ?? '-');

        $pdf->Cell(8, 7.5, (string) ($idx + 1), 1, 0, 'C', $latar);
        $pdf->Cell(22, 7.5, $tanggal_txt, 1, 0, 'C', $latar);
        $pdf->Cell(20, 7.5, $tipe_txt, 1, 0, 'C', $latar);
        $pdf->Cell(44, 7.5, $barang_txt, 1, 0, 'L', $latar);
        $pdf->Cell(30, 7.5, $lokasi_txt, 1, 0, 'L', $latar);
        $pdf->Cell(42, 7.5, $pelapor_txt, 1, 0, 'L', $latar);

        if ($pdf->GetStringWidth($status_txt) > 22) {
            $pdf->SetFont('Arial', '', 7.2);
        }
        $pdf->Cell(24, 7.5, $status_txt, 1, 1, 'C', $latar);
    }
}

$pdf->Output('I', 'Laporan_FindIt_Polibatam_' . date('Ymd') . '.pdf');
