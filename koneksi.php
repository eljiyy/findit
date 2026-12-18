<?php
if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

date_default_timezone_set('Asia/Jakarta');

$db_host = "localhost";
$db_user = "root";
$db_pass = "";
$db_name = "db_findit";

// matikan exception bawaan MySQLi supaya error koneksi bisa ditangani rapi
mysqli_report(MYSQLI_REPORT_OFF);

$koneksi = @mysqli_connect($db_host, $db_user, $db_pass, $db_name);

if (!$koneksi) {
    $kode_error  = mysqli_connect_errno();
    $pesan_mysql = htmlspecialchars(mysqli_connect_error() ?? '', ENT_QUOTES, 'UTF-8');

    if ($kode_error === 2002) {
        $judul_error = "Layanan MySQL di XAMPP Belum Aktif";
        $saran_error = "Buka <b>XAMPP Control Panel</b> lalu klik <b>Start</b> pada modul <b>MySQL</b>.";
    } elseif ($kode_error === 1049) {
        $judul_error = "Database 'db_findit' Belum Tersedia";
        $saran_error = "Pastikan database <b>db_findit</b> beserta tabelnya sudah dibuat di <b>phpMyAdmin</b>.";
    } else {
        $judul_error = "Koneksi ke Database MySQL Gagal";
        $saran_error = "Pastikan MySQL di XAMPP sudah aktif dan database <b>db_findit</b> tersedia.";
    }

    http_response_code(503);
    die("<!DOCTYPE html>
<html lang='id'>
<head>
    <meta charset='UTF-8'>
    <meta name='viewport' content='width=device-width, initial-scale=1.0'>
    <title>Koneksi Database Bermasalah — FindIt Kampus</title>
    <style>
        body { font-family: Arial, Helvetica, sans-serif; background: #F1F5F9; color: #0F172A; margin: 0; padding: 32px 16px; }
        .kotak { max-width: 540px; margin: 40px auto; background: #FFFFFF; border: 1px solid #FECACA; border-top: 4px solid #DC2626; border-radius: 14px; padding: 24px; }
        h2 { margin-top: 0; color: #991B1B; font-size: 20px; }
        p { line-height: 1.6; font-size: 14px; }
        .detail { background: #FEF2F2; color: #991B1B; padding: 10px 12px; border-radius: 8px; font-size: 13px; margin: 12px 0; }
        .tombol { display: inline-block; margin-top: 8px; background: #2563EB; color: #FFFFFF; text-decoration: none; padding: 9px 16px; border-radius: 8px; font-size: 14px; font-weight: bold; }
    </style>
</head>
<body>
    <div class='kotak'>
        <h2>$judul_error</h2>
        <p>$saran_error</p>
        <div class='detail'><strong>Detail MySQL ($kode_error):</strong> $pesan_mysql</div>
        <a class='tombol' href=''>Muat Ulang Halaman</a>
    </div>
</body>
</html>");
}

mysqli_set_charset($koneksi, "utf8mb4");
@mysqli_query($koneksi, "SET time_zone = '+07:00'");

define('NOMOR_WA_ADMIN_CADANGAN', '081572877012');

function normalisasi_nomor_hp($hp)
{
    $angka = preg_replace('/[^0-9]/', '', (string) ($hp ?? ''));
    if (substr($angka, 0, 2) === '62') {
        $angka = '0' . substr($angka, 2);
    }
    return $angka;
}

// pastikan kolom profil & verifikasi tersedia serta selaraskan 3 nama file sampel awal
function sinkronkan_struktur_db($koneksi)
{
    if (!empty($_SESSION['_findit_schema_v4']) || !$koneksi) {
        return;
    }

    $kolom_users = [];
    $res_kol     = @mysqli_query($koneksi, "SHOW COLUMNS FROM users");
    if ($res_kol) {
        while ($k = mysqli_fetch_assoc($res_kol)) {
            $kolom_users[] = strtolower($k['Field']);
        }
    }

    $kolom_tambahan = [
        'foto_profil' => "ALTER TABLE users ADD COLUMN foto_profil VARCHAR(255) NULL",
        'no_hp'       => "ALTER TABLE users ADD COLUMN no_hp VARCHAR(30) NULL",
        'prodi'       => "ALTER TABLE users ADD COLUMN prodi VARCHAR(100) NULL",
    ];
    foreach ($kolom_tambahan as $nama_kol => $sql_alter) {
        if (count($kolom_users) > 0 && !in_array($nama_kol, $kolom_users, true)) {
            @mysqli_query($koneksi, $sql_alter);
        }
    }

    $kolom_laporan = [];
    $res_lap_kol   = @mysqli_query($koneksi, "SHOW COLUMNS FROM laporan_barang");
    if ($res_lap_kol) {
        while ($k = mysqli_fetch_assoc($res_lap_kol)) {
            $kolom_laporan[] = strtolower($k['Field']);
        }
    }

    if (count($kolom_laporan) > 0 && !in_array('status_verifikasi', $kolom_laporan, true)) {
        @mysqli_query($koneksi, "ALTER TABLE laporan_barang ADD COLUMN status_verifikasi VARCHAR(20) NOT NULL DEFAULT 'Valid'");
    }
    if (count($kolom_laporan) > 0 && !in_array('catatan_admin', $kolom_laporan, true)) {
        @mysqli_query($koneksi, "ALTER TABLE laporan_barang ADD COLUMN catatan_admin VARCHAR(255) NULL");
    }

    @mysqli_query(
        $koneksi,
        "CREATE TABLE IF NOT EXISTS notifikasi (
            id_notifikasi INT AUTO_INCREMENT PRIMARY KEY,
            id_user INT NOT NULL,
            jenis VARCHAR(30) NOT NULL,
            judul VARCHAR(255) NULL,
            pesan TEXT NOT NULL,
            tautan VARCHAR(255) NOT NULL,
            sudah_dibaca TINYINT(1) NOT NULL DEFAULT 0,
            waktu DATETIME NOT NULL
        )"
    );

    $kolom_notif = [];
    $res_not_kol = @mysqli_query($koneksi, "SHOW COLUMNS FROM notifikasi");
    if ($res_not_kol) {
        while ($kn = mysqli_fetch_assoc($res_not_kol)) {
            $kolom_notif[strtolower($kn['Field'])] = strtolower($kn['Type']);
        }
    }
    if (count($kolom_notif) > 0 && !isset($kolom_notif['judul'])) {
        @mysqli_query($koneksi, "ALTER TABLE notifikasi ADD COLUMN judul VARCHAR(255) NULL AFTER jenis");
    }
    if (isset($kolom_notif['pesan']) && strpos($kolom_notif['pesan'], 'varchar') !== false) {
        @mysqli_query($koneksi, "ALTER TABLE notifikasi MODIFY COLUMN pesan TEXT NOT NULL");
    }

    if (is_dir('uploads')) {
        $berkas_uploads = @scandir('uploads');
        if (is_array($berkas_uploads)) {
            foreach (['iphone_maroon', 'macbook_silver', 'tumbler_stanley'] as $dasar_sampel) {
                $file_asli = '';
                foreach ($berkas_uploads as $item_file) {
                    if ($item_file === '.' || $item_file === '..') {
                        continue;
                    }
                    if (strtolower(pathinfo($item_file, PATHINFO_FILENAME)) === $dasar_sampel) {
                        $file_asli = $item_file;
                        break;
                    }
                }
                if ($file_asli !== '') {
                    $pola_foto = $dasar_sampel . '.%';
                    $stmt_sync = @mysqli_prepare($koneksi, "UPDATE laporan_barang SET foto = ? WHERE foto LIKE ? AND foto <> ?");
                    if ($stmt_sync) {
                        mysqli_stmt_bind_param($stmt_sync, "sss", $file_asli, $pola_foto, $file_asli);
                        @mysqli_stmt_execute($stmt_sync);
                        mysqli_stmt_close($stmt_sync);
                    }
                }
            }
        }
    }

    $indeks_laporan = [];
    $res_idx        = @mysqli_query($koneksi, "SHOW INDEX FROM laporan_barang");
    if ($res_idx) {
        while ($ix = mysqli_fetch_assoc($res_idx)) {
            $indeks_laporan[] = strtolower($ix['Key_name']);
        }
    }
    $indeks_wajib = [
        'idx_laporan_tanggal'  => "CREATE INDEX idx_laporan_tanggal ON laporan_barang (tanggal)",
        'idx_laporan_status'   => "CREATE INDEX idx_laporan_status ON laporan_barang (status)",
        'idx_laporan_tipe'     => "CREATE INDEX idx_laporan_tipe ON laporan_barang (tipe)",
        'idx_laporan_kategori' => "CREATE INDEX idx_laporan_kategori ON laporan_barang (id_kategori)",
    ];
    foreach ($indeks_wajib as $nama_idx => $sql_idx) {
        if (count($indeks_laporan) > 0 && !in_array($nama_idx, $indeks_laporan, true)) {
            @mysqli_query($koneksi, $sql_idx);
        }
    }

    $_SESSION['_findit_schema_v4'] = 1;
}

sinkronkan_struktur_db($koneksi);

function aman($teks)
{
    return htmlspecialchars($teks ?? '', ENT_QUOTES, 'UTF-8');
}

function cek_login()
{
    if (!isset($_SESSION['id_user'])) {
        $_SESSION['gagal'] = "Silakan login terlebih dahulu untuk mengakses aplikasi.";
        header("Location: login.php");
        exit;
    }
}

function wajib_admin()
{
    cek_login();
    if (!isset($_SESSION['role']) || $_SESSION['role'] !== 'admin') {
        $_SESSION['gagal'] = "Akses ditolak! Halaman ini khusus untuk Admin.";
        header("Location: index.php");
        exit;
    }
}

function cek_admin()
{
    wajib_admin();
}

function validasi_kontak($kontak)
{
    $nilai = trim((string) ($kontak ?? ''));
    if ($nilai === '') {
        return false;
    }
    if (filter_var($nilai, FILTER_VALIDATE_EMAIL)) {
        return true;
    }

    $bersih = preg_replace('/[\s-]+/', '', $nilai);
    if (preg_match('/^08[0-9]{8,13}$/', $bersih)) {
        return true;
    }
    if (preg_match('/^\+62[1-9][0-9]{7,12}$/', $bersih)) {
        $jumlah_digit = strlen(substr($bersih, 1));
        return ($jumlah_digit >= 10 && $jumlah_digit <= 15);
    }
    return false;
}

function validasi_tanggal($tanggal)
{
    $pecah = explode('-', trim((string) ($tanggal ?? '')));
    if (count($pecah) !== 3 || !ctype_digit($pecah[0]) || !ctype_digit($pecah[1]) || !ctype_digit($pecah[2])) {
        return false;
    }
    return checkdate((int) $pecah[1], (int) $pecah[2], (int) $pecah[0]);
}

function validasi_tanggal_kejadian($tanggal)
{
    if (!validasi_tanggal($tanggal)) {
        return "Format tanggal kejadian tidak valid!";
    }
    if ($tanggal < '2020-01-01') {
        return "Tanggal kejadian tidak masuk akal! Pilih tanggal mulai tahun 2020 hingga hari ini.";
    }
    if ($tanggal > date('Y-m-d')) {
        return "Tanggal kejadian tidak boleh melebihi tanggal hari ini!";
    }
    return "";
}

function format_tanggal_indo($tanggal)
{
    if (empty($tanggal) || $tanggal === '0000-00-00') {
        return '-';
    }
    $nama_bulan = [
        1 => 'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
        'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'
    ];
    $pecah = explode('-', substr($tanggal, 0, 10));
    if (count($pecah) !== 3) {
        return $tanggal;
    }
    $bulan      = (int) $pecah[1];
    $hari       = (int) $pecah[2];
    $teks_bulan = isset($nama_bulan[$bulan]) ? $nama_bulan[$bulan] : '';
    return $hari . ' ' . $teks_bulan . ' ' . $pecah[0];
}

function waktu_relatif($waktu)
{
    if (empty($waktu)) {
        return '-';
    }
    $ts = strtotime($waktu);
    if (!$ts) {
        return '-';
    }
    $selisih = time() - $ts;
    if ($selisih < 60) {
        return 'Baru saja';
    }
    if ($selisih < 3600) {
        return floor($selisih / 60) . ' menit yang lalu';
    }
    if ($selisih < 86400) {
        $jam        = floor($selisih / 3600);
        $sisa_menit = floor(($selisih % 3600) / 60);
        return $jam . ' jam' . ($sisa_menit > 0 ? ' ' . $sisa_menit . ' menit' : '') . ' yang lalu';
    }
    if ($selisih < (30 * 86400)) {
        $hari     = floor($selisih / 86400);
        $sisa_jam = floor(($selisih % 86400) / 3600);
        return $hari . ' hari' . ($sisa_jam > 0 ? ' ' . $sisa_jam . ' jam' : '') . ' yang lalu';
    }
    return format_tanggal_indo($waktu);
}

function badge_status($status)
{
    if ($status === 'Aktif') {
        return '<span class="badge badge-aktif">Aktif</span>';
    } elseif ($status === 'Cocok/Ditemukan') {
        return '<span class="badge badge-cocok">Cocok/Ditemukan</span>';
    } elseif ($status === 'Dikembalikan') {
        return '<span class="badge badge-dikembalikan">Dikembalikan</span>';
    }
    return '<span class="badge badge-ditutup">Ditutup</span>';
}

function badge_tipe($tipe)
{
    if ($tipe === 'Hilang') {
        return '<span class="badge badge-hilang">Hilang</span>';
    }
    return '<span class="badge badge-ditemukan">Ditemukan</span>';
}

function badge_verifikasi($status_verifikasi)
{
    $nilai = trim((string) ($status_verifikasi ?? 'Valid'));
    if ($nilai === 'Menunggu') {
        return '<span class="badge badge-menunggu">Menunggu Verifikasi</span>';
    } elseif ($nilai === 'Tidak Valid') {
        return '<span class="badge badge-tidak-valid">Tidak Valid</span>';
    }
    return '<span class="badge badge-valid">Terverifikasi Valid</span>';
}

// ubah awalan 08 menjadi 628 agar langsung terbuka di https://wa.me/
function format_nomor_wa($kontak)
{
    $angka = str_replace([' ', '-', '+'], '', trim($kontak ?? ''));
    if ($angka === '' || !ctype_digit($angka)) {
        return '';
    }
    if (substr($angka, 0, 1) === '0') {
        return '62' . substr($angka, 1);
    }
    return $angka;
}

// catat riwayat aktivitas pribadi ke tabel notifikasi dengan judul dan penjelasan detail
function catat_notifikasi($koneksi, $id_user, $jenis, $pesan, $tautan = '', $judul = '')
{
    $id_user = (int) $id_user;
    if ($id_user <= 0 || !$koneksi) {
        return;
    }

    $judul_final = trim((string) ($judul ?? ''));
    if ($judul_final === '') {
        $peta_judul = [
            'valid'       => 'Laporan Dinyatakan Valid',
            'tidak_valid' => 'Laporan Dinyatakan Tidak Valid',
            'status'      => 'Status Laporan Diperbarui',
            'edit'        => 'Perubahan Data Laporan',
            'hapus'       => 'Laporan Dihapus',
            'tambah'      => 'Laporan Baru Dicatat',
            'akun'        => 'Pembaruan Keamanan & Profil Akun',
        ];
        $judul_final = $peta_judul[$jenis] ?? 'Pemberitahuan Sistem';
    }

    $stmt = @mysqli_prepare(
        $koneksi,
        "INSERT INTO notifikasi (id_user, jenis, judul, pesan, tautan, sudah_dibaca, waktu) VALUES (?, ?, ?, ?, ?, 0, NOW())"
    );
    if ($stmt) {
        mysqli_stmt_bind_param($stmt, "issss", $id_user, $jenis, $judul_final, $pesan, $tautan);
        @mysqli_stmt_execute($stmt);
        mysqli_stmt_close($stmt);
    }
}

function pecah_isi_notifikasi($notif)
{
    $judul  = trim((string) ($notif['judul'] ?? ''));
    $detail = trim((string) ($notif['pesan'] ?? ''));
    if ($judul === '') {
        $jenis      = $notif['jenis'] ?? '';
        $peta_judul = [
            'valid'       => 'Laporan Dinyatakan Valid',
            'tidak_valid' => 'Laporan Dinyatakan Tidak Valid',
            'status'      => 'Status Laporan Diperbarui',
            'edit'        => 'Perubahan Data Laporan',
            'hapus'       => 'Laporan Dihapus',
            'tambah'      => 'Laporan Baru Dicatat',
            'akun'        => 'Pembaruan Keamanan & Profil Akun',
        ];
        $judul = $peta_judul[$jenis] ?? 'Pemberitahuan FindIt';
    }
    return [
        'judul'  => $judul,
        'detail' => $detail,
    ];
}

function cari_id_user_by_nim($koneksi, $nim)
{
    $nim_bersih = trim((string) ($nim ?? ''));
    if ($nim_bersih === '' || !$koneksi) {
        return 0;
    }
    $stmt = @mysqli_prepare($koneksi, "SELECT id_user FROM users WHERE nim = ? LIMIT 1");
    if (!$stmt) {
        return 0;
    }
    mysqli_stmt_bind_param($stmt, "s", $nim_bersih);
    @mysqli_stmt_execute($stmt);
    $row = mysqli_fetch_assoc(mysqli_stmt_get_result($stmt));
    mysqli_stmt_close($stmt);
    return $row ? (int) $row['id_user'] : 0;
}

function kirim_notifikasi_ke_admin($koneksi, $jenis, $pesan, $tautan = '', $judul = '')
{
    if (!$koneksi) {
        return;
    }
    $res_adm = @mysqli_query($koneksi, "SELECT id_user FROM users WHERE role = 'admin'");
    if ($res_adm) {
        while ($adm = mysqli_fetch_assoc($res_adm)) {
            catat_notifikasi($koneksi, (int) $adm['id_user'], $jenis, $pesan, $tautan, $judul);
        }
    }
}

function daftar_mahasiswa_notif($koneksi)
{
    $daftar = [];
    if (!$koneksi) {
        return $daftar;
    }
    $res = @mysqli_query($koneksi, "SELECT id_user, nama, nim FROM users WHERE role = 'mahasiswa' ORDER BY nama ASC");
    if ($res) {
        while ($row = mysqli_fetch_assoc($res)) {
            $daftar[] = $row;
        }
    }
    return $daftar;
}

// tentukan warna kartu thumbnail & ilustrasi SVG sesuai kategori barang
function katalog_kategori_info($nama_kategori)
{
    $k = strtolower(trim($nama_kategori ?? ''));

    if (strpos($k, 'elektronik') !== false || strpos($k, 'laptop') !== false || strpos($k, 'hp') !== false) {
        return [
            'kelas' => 'thumb-elektronik',
            'svg'   => '<svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="14" rx="2"></rect><line x1="8" y1="21" x2="16" y2="21"></line><line x1="12" y1="17" x2="12" y2="21"></line></svg>',
        ];
    }
    if (strpos($k, 'dompet') !== false || strpos($k, 'kartu') !== false || strpos($k, 'ktm') !== false) {
        return [
            'kelas' => 'thumb-dompet',
            'svg'   => '<svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="5" width="20" height="14" rx="2"></rect><line x1="2" y1="10" x2="22" y2="10"></line><line x1="6" y1="15" x2="10" y2="15"></line></svg>',
        ];
    }
    if (strpos($k, 'kunci') !== false) {
        return [
            'kelas' => 'thumb-kunci',
            'svg'   => '<svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"></path></svg>',
        ];
    }
    if (strpos($k, 'buku') !== false || strpos($k, 'tulis') !== false || strpos($k, 'dokumen') !== false) {
        return [
            'kelas' => 'thumb-buku',
            'svg'   => '<svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path></svg>',
        ];
    }
    if (strpos($k, 'botol') !== false || strpos($k, 'makan') !== false || strpos($k, 'tumbler') !== false) {
        return [
            'kelas' => 'thumb-botol',
            'svg'   => '<svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10 2h4"></path><path d="M12 2v3"></path><rect x="8" y="5" width="8" height="16" rx="2"></rect><line x1="8" y1="10" x2="16" y2="10"></line></svg>',
        ];
    }

    return [
        'kelas' => 'thumb-aksesoris',
        'svg'   => '<svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path><polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline><line x1="12" y1="22.08" x2="12" y2="12"></line></svg>',
    ];
}

// cari file foto barang di uploads/, termasuk kecocokan huruf besar/kecil & ekstensi alternatif
function tampilkan_foto_barang($nama_file)
{
    $nama = basename(trim((string) ($nama_file ?? '')));
    if ($nama === '' || $nama === '.' || $nama === '..') {
        return null;
    }

    if (is_file('uploads/' . $nama)) {
        return 'uploads/' . $nama;
    }

    if (!is_dir('uploads')) {
        return null;
    }

    $daftar_file = @scandir('uploads');
    if (!is_array($daftar_file)) {
        return null;
    }

    $nama_lower  = strtolower($nama);
    $dasar_lower = strtolower(pathinfo($nama, PATHINFO_FILENAME));
    $ekstensi_ok = ['png', 'jpg', 'jpeg', 'webp'];

    foreach ($daftar_file as $file_di_disk) {
        if ($file_di_disk === '.' || $file_di_disk === '..' || !is_file('uploads/' . $file_di_disk)) {
            continue;
        }
        if (strtolower($file_di_disk) === $nama_lower) {
            return 'uploads/' . $file_di_disk;
        }
    }

    if ($dasar_lower !== '') {
        foreach ($daftar_file as $file_di_disk) {
            if ($file_di_disk === '.' || $file_di_disk === '..' || !is_file('uploads/' . $file_di_disk)) {
                continue;
            }
            $eks_disk   = strtolower(pathinfo($file_di_disk, PATHINFO_EXTENSION));
            $dasar_disk = strtolower(pathinfo($file_di_disk, PATHINFO_FILENAME));
            if ($dasar_disk === $dasar_lower && in_array($eks_disk, $ekstensi_ok, true)) {
                return 'uploads/' . $file_di_disk;
            }
        }
    }

    return null;
}

function tampilkan_foto_profil($nama_file)
{
    $nama = basename(trim((string) ($nama_file ?? '')));
    if ($nama === '' || $nama === '.' || $nama === '..') {
        return null;
    }
    $jalur = 'uploads/profil/' . $nama;
    return is_file($jalur) ? $jalur : null;
}

function validasi_gambar_upload($berkas, $maks_byte, &$ekstensi_keluar, &$pesan_error)
{
    $ekstensi_keluar = '';
    if (!isset($berkas['error']) || $berkas['error'] === UPLOAD_ERR_INI_SIZE || $berkas['error'] === UPLOAD_ERR_FORM_SIZE) {
        $batas_mb    = round($maks_byte / (1024 * 1024));
        $pesan_error = "Ukuran file terlalu besar! Maksimal {$batas_mb} MB.";
        return false;
    }
    if ($berkas['error'] !== UPLOAD_ERR_OK || empty($berkas['tmp_name']) || !is_uploaded_file($berkas['tmp_name'])) {
        $pesan_error = "Terjadi kesalahan saat mengunggah file ke server.";
        return false;
    }

    $ekstensi = strtolower(pathinfo((string) ($berkas['name'] ?? ''), PATHINFO_EXTENSION));
    if (!in_array($ekstensi, ['jpg', 'jpeg', 'png', 'webp'], true)) {
        $pesan_error = "File ditolak! Hanya gambar berformat JPG, JPEG, PNG, atau WebP yang diizinkan.";
        return false;
    }

    if ((int) ($berkas['size'] ?? 0) <= 0 || (int) $berkas['size'] > $maks_byte) {
        $batas_mb    = round($maks_byte / (1024 * 1024));
        $pesan_error = "Ukuran file melebihi batas maksimal {$batas_mb} MB.";
        return false;
    }

    $mime_valid = ['image/jpeg', 'image/png', 'image/webp'];
    if (function_exists('finfo_open')) {
        $finfo     = @finfo_open(FILEINFO_MIME_TYPE);
        $mime_asli = $finfo ? @finfo_file($finfo, $berkas['tmp_name']) : '';
        if ($finfo) {
            @finfo_close($finfo);
        }
        if (!in_array(strtolower((string) $mime_asli), $mime_valid, true)) {
            $pesan_error = "File ditolak! Isi file harus berupa gambar asli JPG, JPEG, PNG, atau WebP.";
            return false;
        }
    } elseif (function_exists('mime_content_type')) {
        $mime_asli = @mime_content_type($berkas['tmp_name']);
        if (!in_array(strtolower((string) $mime_asli), $mime_valid, true)) {
            $pesan_error = "File ditolak! Isi file harus berupa gambar asli JPG, JPEG, PNG, atau WebP.";
            return false;
        }
    }

    $info_gambar = @getimagesize($berkas['tmp_name']);
    if (!$info_gambar || empty($info_gambar['mime']) || !in_array(strtolower($info_gambar['mime']), $mime_valid, true)) {
        $pesan_error = "File ditolak! Gambar rusak atau bukan file gambar yang valid.";
        return false;
    }

    $ekstensi_keluar = $ekstensi;
    return true;
}

function proses_upload_avatar($nama_field, &$nama_tersimpan, &$pesan_error)
{
    $nama_tersimpan = '';
    if (!isset($_FILES[$nama_field]) || $_FILES[$nama_field]['error'] === UPLOAD_ERR_NO_FILE) {
        return true;
    }

    $ekstensi = '';
    if (!validasi_gambar_upload($_FILES[$nama_field], 2 * 1024 * 1024, $ekstensi, $pesan_error)) {
        return false;
    }

    if (!is_dir('uploads/profil')) {
        mkdir('uploads/profil', 0755, true);
    }

    $nama_tujuan = 'avatar_' . time() . '_' . mt_rand(100, 999) . '.' . $ekstensi;
    if (!move_uploaded_file($_FILES[$nama_field]['tmp_name'], 'uploads/profil/' . $nama_tujuan)) {
        $pesan_error = "Gagal menyimpan foto profil ke folder uploads/profil/.";
        return false;
    }

    $nama_tersimpan = $nama_tujuan;
    return true;
}

function hapus_foto_profil($nama_file)
{
    $nama = basename(trim((string) ($nama_file ?? '')));
    if ($nama === '' || $nama === '.' || $nama === '..') {
        return;
    }
    $jalur = 'uploads/profil/' . $nama;
    if (is_file($jalur)) {
        @unlink($jalur);
    }
}

function proses_upload_berkas($nama_field, $awalan, $ekstensi_diizinkan, $maks_byte, &$nama_tersimpan, &$pesan_error)
{
    $nama_tersimpan = '';
    if (!isset($_FILES[$nama_field]) || $_FILES[$nama_field]['error'] === UPLOAD_ERR_NO_FILE) {
        return true;
    }

    $ekstensi = '';
    if (!validasi_gambar_upload($_FILES[$nama_field], $maks_byte, $ekstensi, $pesan_error)) {
        return false;
    }

    if (!is_dir('uploads')) {
        mkdir('uploads', 0755, true);
    }

    $nama_dasar = pathinfo((string) ($_FILES[$nama_field]['name'] ?? ''), PATHINFO_FILENAME);
    $nama_dasar = preg_replace('/[^a-zA-Z0-9_-]/', '_', $nama_dasar);
    $nama_dasar = trim(substr($nama_dasar, 0, 40), '_');
    if ($nama_dasar === '') {
        $nama_dasar = 'berkas';
    }

    $nama_tujuan = $awalan . '_' . time() . '_' . mt_rand(100, 999) . '_' . $nama_dasar . '.' . $ekstensi;
    if (!move_uploaded_file($_FILES[$nama_field]['tmp_name'], 'uploads/' . $nama_tujuan)) {
        $pesan_error = "Gagal menyimpan file ke folder uploads/.";
        return false;
    }

    $nama_tersimpan = $nama_tujuan;
    return true;
}

// jangan hapus 3 file bawaan sampel agar data demo tetap utuh
function hapus_file_upload($nama_file)
{
    $nama        = basename(trim((string) ($nama_file ?? '')));
    $file_sampel = ['iphone_maroon.png', 'macbook_silver.jpg', 'macbook_silver.png', 'tumbler_stanley.jpg', 'tumbler_stanley.png'];
    if ($nama === '' || in_array(strtolower($nama), $file_sampel, true)) {
        return;
    }
    $jalur = 'uploads/' . $nama;
    if (is_file($jalur)) {
        @unlink($jalur);
    }
}

function kirim_notif_hasil_admin($koneksi, $id_laporan, $nama_barang, $verifikasi_baru, $verifikasi_lama, $status_baru, $catatan_admin, $id_target_mhs, $apakah_edit = false)
{
    $id_target_mhs = (int) $id_target_mhs;
    if ($id_target_mhs <= 0 || !$koneksi) {
        return '';
    }

    $stmt_cek = @mysqli_prepare($koneksi, "SELECT nama FROM users WHERE id_user = ? AND role = 'mahasiswa' LIMIT 1");
    if (!$stmt_cek) {
        return '';
    }
    mysqli_stmt_bind_param($stmt_cek, "i", $id_target_mhs);
    @mysqli_stmt_execute($stmt_cek);
    $row_mhs = mysqli_fetch_assoc(mysqli_stmt_get_result($stmt_cek));
    mysqli_stmt_close($stmt_cek);

    if (!$row_mhs) {
        return '';
    }

    $nama_admin = trim((string) ($_SESSION['nama'] ?? 'Petugas Admin'));

    if ($verifikasi_baru === 'Valid' && $verifikasi_baru !== $verifikasi_lama) {
        $jenis = 'valid';
        $judul = "Laporan Dinyatakan Valid — {$nama_barang}";
        $pesan = "Petugas Admin ({$nama_admin}) telah mengecek laporan '{$nama_barang}' dan menyatakannya valid. Laporan Anda kini sudah tampil di halaman Beranda dan dapat dilihat oleh civitas kampus.";
    } elseif ($verifikasi_baru === 'Tidak Valid' && $verifikasi_baru !== $verifikasi_lama) {
        $jenis = 'tidak_valid';
        $judul = "Laporan Perlu Perbaikan (Tidak Valid) — {$nama_barang}";
        $pesan = "Petugas Admin ({$nama_admin}) menandai laporan '{$nama_barang}' sebagai tidak valid sehingga belum ditampilkan di Beranda. Silakan buka halaman edit laporan Anda untuk memperbaiki datanya lalu kirim ulang.";
    } elseif ($verifikasi_baru === 'Menunggu' && $verifikasi_baru !== $verifikasi_lama) {
        $jenis = 'status';
        $judul = "Status Verifikasi Diatur Menunggu — {$nama_barang}";
        $pesan = "Petugas Admin ({$nama_admin}) mengatur status verifikasi laporan '{$nama_barang}' kembali ke tahap menunggu pemeriksaan. Laporan sementara disembunyikan dari Beranda sampai pengecekan selesai.";
    } else {
        $jenis = $apakah_edit ? 'edit' : ($verifikasi_baru === 'Valid' ? 'valid' : ($verifikasi_baru === 'Tidak Valid' ? 'tidak_valid' : 'status'));
        $judul = "Status Laporan Diperbarui — {$nama_barang}";
        $pesan = "Petugas Admin ({$nama_admin}) memperbarui laporan '{$nama_barang}' dengan status penyelesaian '{$status_baru}' dan verifikasi '{$verifikasi_baru}'. Silakan buka rincian laporan untuk melihat informasi terbaru.";
    }

    $catatan = trim((string) ($catatan_admin ?? ''));
    if ($catatan !== '') {
        $pesan .= " Catatan Admin: " . $catatan;
    }

    catat_notifikasi($koneksi, $id_target_mhs, $jenis, $pesan, "detail_laporan.php?id=" . (int) $id_laporan, $judul);
    return $row_mhs['nama'];
}

function ambil_notif_verifikasi($koneksi, $id_user)
{
    $hasil   = [];
    $id_user = (int) $id_user;
    if ($id_user <= 0 || !$koneksi) {
        return $hasil;
    }

    $stmt = @mysqli_prepare(
        $koneksi,
        "SELECT id_notifikasi, jenis, judul, pesan, tautan, waktu
         FROM notifikasi
         WHERE id_user = ? AND sudah_dibaca = 0 AND jenis IN ('valid', 'tidak_valid', 'status', 'edit')
         ORDER BY waktu DESC, id_notifikasi DESC
         LIMIT 4"
    );
    if ($stmt) {
        mysqli_stmt_bind_param($stmt, "i", $id_user);
        @mysqli_stmt_execute($stmt);
        $res = mysqli_stmt_get_result($stmt);
        while ($row = mysqli_fetch_assoc($res)) {
            $hasil[] = $row;
        }
        mysqli_stmt_close($stmt);
    }
    return $hasil;
}

function hitung_pagination($total_data, $halaman_mentah, $per_halaman = 12)
{
    $total_data   = max(0, (int) $total_data);
    $per_halaman  = max(1, (int) $per_halaman);
    $total_hal    = ($total_data > 0) ? (int) ceil($total_data / $per_halaman) : 1;

    $halaman_valid = filter_var($halaman_mentah, FILTER_VALIDATE_INT);
    if ($halaman_valid === false || $halaman_valid < 1) {
        $halaman = 1;
    } elseif ($halaman_valid > $total_hal) {
        $halaman = $total_hal;
    } else {
        $halaman = $halaman_valid;
    }

    $offset     = ($halaman - 1) * $per_halaman;
    $mulai_item = ($total_data > 0) ? ($offset + 1) : 0;
    $akhir_item = ($total_data > 0) ? min($offset + $per_halaman, $total_data) : 0;

    return [
        'total_data'    => $total_data,
        'per_halaman'   => $per_halaman,
        'total_halaman' => $total_hal,
        'halaman'       => $halaman,
        'offset'        => $offset,
        'mulai_item'    => $mulai_item,
        'akhir_item'    => $akhir_item,
    ];
}

function render_pagination($pg, $base_file, $params = [], $label_item = 'laporan', $anchor = '')
{
    if (empty($pg['total_data']) || (int) $pg['total_data'] <= 0) {
        return '';
    }

    $halaman   = (int) $pg['halaman'];
    $total_hal = (int) $pg['total_halaman'];
    $param_ok  = [];
    foreach ($params as $kunci => $nilai) {
        if ($nilai !== '' && $nilai !== null && $nilai !== 0 && $nilai !== '0') {
            $param_ok[$kunci] = $nilai;
        }
    }

    $buat_url = function ($hal) use ($base_file, $param_ok, $anchor) {
        $q         = $param_ok;
        $q['page'] = (int) $hal;
        $tautan    = $base_file . '?' . http_build_query($q);
        if ($anchor !== '') {
            $tautan .= '#' . ltrim($anchor, '#');
        }
        return aman($tautan);
    };

    $cetak_tombol = function ($hal, $teks, $aktif = false, $aria_label = '', $judul = '') use ($buat_url) {
        $url       = $buat_url($hal);
        $atribut   = $aria_label !== '' ? ' aria-label="' . aman($aria_label) . '"' : '';
        $atribut  .= $judul !== '' ? ' title="' . aman($judul) . '"' : '';
        if ($aktif) {
            return '<a href="' . $url . '" class="pagination-tombol aktif" aria-current="page"' . $atribut . '>' . $teks . '</a>';
        }
        return '<a href="' . $url . '" class="pagination-tombol"' . $atribut . '>' . $teks . '</a>';
    };

    $html  = '<nav class="pagination-wrap" aria-label="Navigasi halaman">';
    $html .= '<div class="pagination-info angka-tabular">Menampilkan '
          . (int) $pg['mulai_item'] . '&ndash;' . (int) $pg['akhir_item']
          . ' dari ' . (int) $pg['total_data'] . ' ' . aman($label_item)
          . ' &bull; Halaman ' . $halaman . ' dari ' . $total_hal . '</div>';
    $html .= '<div class="pagination-daftar">';

    if ($halaman > 1) {
        $html .= $cetak_tombol($halaman - 1, '&laquo;', false, 'Halaman sebelumnya', 'Sebelumnya');
    }

    if ($total_hal <= 7) {
        for ($i = 1; $i <= $total_hal; $i++) {
            $html .= $cetak_tombol($i, (string) $i, ($i === $halaman));
        }
    } else {
        $html .= $cetak_tombol(1, '1', ($halaman === 1));

        if ($halaman <= 3) {
            $awal  = 2;
            $akhir = 4;
        } elseif ($halaman >= $total_hal - 2) {
            $awal  = $total_hal - 3;
            $akhir = $total_hal - 1;
        } else {
            $awal  = $halaman - 1;
            $akhir = $halaman + 1;
        }

        if ($awal > 2) {
            $html .= '<span class="pagination-elipsis" aria-hidden="true">&hellip;</span>';
        }

        for ($i = $awal; $i <= $akhir; $i++) {
            $html .= $cetak_tombol($i, (string) $i, ($i === $halaman));
        }

        if ($akhir < $total_hal - 1) {
            $html .= '<span class="pagination-elipsis" aria-hidden="true">&hellip;</span>';
        }

        $html .= $cetak_tombol($total_hal, (string) $total_hal, ($halaman === $total_hal));
    }

    if ($halaman < $total_hal) {
        $html .= $cetak_tombol($halaman + 1, '&raquo;', false, 'Halaman berikutnya', 'Berikutnya');
    }

    $html .= '</div>';
    $html .= '</nav>';
    return $html;
}
?>