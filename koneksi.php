<?php
if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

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
    if (!empty($_SESSION['_findit_schema_v2']) || !$koneksi) {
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
            pesan VARCHAR(255) NOT NULL,
            tautan VARCHAR(255) NOT NULL,
            sudah_dibaca TINYINT(1) NOT NULL DEFAULT 0,
            waktu DATETIME NOT NULL
        )"
    );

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

    $_SESSION['_findit_schema_v2'] = 1;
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
    $angka = str_replace([' ', '-', '+'], '', trim($kontak ?? ''));
    if ($angka === '' || !ctype_digit($angka)) {
        return false;
    }
    $panjang = strlen($angka);
    return ($panjang >= 9 && $panjang <= 15);
}

function validasi_tanggal($tanggal)
{
    $pecah = explode('-', trim($tanggal ?? ''));
    if (count($pecah) !== 3 || !ctype_digit($pecah[0]) || !ctype_digit($pecah[1]) || !ctype_digit($pecah[2])) {
        return false;
    }
    return checkdate((int) $pecah[1], (int) $pecah[2], (int) $pecah[0]);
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
    $selisih = time() - strtotime($waktu);
    if ($selisih < 60) {
        return 'Baru saja';
    }
    if ($selisih < 3600) {
        return floor($selisih / 60) . ' menit lalu';
    }
    if ($selisih < 86400) {
        return floor($selisih / 3600) . ' jam lalu';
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

// catat riwayat aktivitas pribadi ke tabel notifikasi; abaikan jika tabel belum tersedia
function catat_notifikasi($koneksi, $id_user, $jenis, $pesan, $tautan = '')
{
    $id_user = (int) $id_user;
    if ($id_user <= 0 || !$koneksi) {
        return;
    }
    $stmt = @mysqli_prepare(
        $koneksi,
        "INSERT INTO notifikasi (id_user, jenis, pesan, tautan, sudah_dibaca, waktu) VALUES (?, ?, ?, ?, 0, NOW())"
    );
    if ($stmt) {
        mysqli_stmt_bind_param($stmt, "isss", $id_user, $jenis, $pesan, $tautan);
        @mysqli_stmt_execute($stmt);
        mysqli_stmt_close($stmt);
    }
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

function kirim_notifikasi_ke_admin($koneksi, $jenis, $pesan, $tautan = '')
{
    if (!$koneksi) {
        return;
    }
    $res_adm = @mysqli_query($koneksi, "SELECT id_user FROM users WHERE role = 'admin'");
    if ($res_adm) {
        while ($adm = mysqli_fetch_assoc($res_adm)) {
            catat_notifikasi($koneksi, (int) $adm['id_user'], $jenis, $pesan, $tautan);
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

function proses_upload_avatar($nama_field, &$nama_tersimpan, &$pesan_error)
{
    $nama_tersimpan = '';
    if (!isset($_FILES[$nama_field]) || $_FILES[$nama_field]['error'] === UPLOAD_ERR_NO_FILE) {
        return true;
    }

    $berkas = $_FILES[$nama_field];
    if ($berkas['error'] === UPLOAD_ERR_INI_SIZE || $berkas['error'] === UPLOAD_ERR_FORM_SIZE) {
        $pesan_error = "Ukuran foto profil terlalu besar! Maksimal 2 MB.";
        return false;
    }
    if ($berkas['error'] !== UPLOAD_ERR_OK) {
        $pesan_error = "Gagal mengunggah foto profil ke server.";
        return false;
    }

    $ekstensi = strtolower(pathinfo($berkas['name'], PATHINFO_EXTENSION));
    if (!in_array($ekstensi, ['jpg', 'jpeg', 'png', 'webp'], true)) {
        $pesan_error = "Format foto profil tidak valid! Gunakan JPG, JPEG, PNG, atau WebP.";
        return false;
    }

    if ((int) $berkas['size'] <= 0 || (int) $berkas['size'] > (2 * 1024 * 1024)) {
        $pesan_error = "Ukuran foto profil melebihi batas 2 MB.";
        return false;
    }

    if (!@getimagesize($berkas['tmp_name'])) {
        $pesan_error = "File gambar foto profil tidak valid.";
        return false;
    }

    if (!is_dir('uploads/profil')) {
        mkdir('uploads/profil', 0755, true);
    }

    $nama_tujuan = 'avatar_' . time() . '_' . mt_rand(100, 999) . '.' . $ekstensi;
    if (!move_uploaded_file($berkas['tmp_name'], 'uploads/profil/' . $nama_tujuan)) {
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

    $berkas = $_FILES[$nama_field];
    if ($berkas['error'] === UPLOAD_ERR_INI_SIZE || $berkas['error'] === UPLOAD_ERR_FORM_SIZE) {
        $batas_mb    = round($maks_byte / (1024 * 1024));
        $pesan_error = "Ukuran file terlalu besar! Maksimal {$batas_mb} MB.";
        return false;
    }
    if ($berkas['error'] !== UPLOAD_ERR_OK) {
        $pesan_error = "Terjadi kesalahan saat mengunggah file ke server.";
        return false;
    }

    $ekstensi = strtolower(pathinfo($berkas['name'], PATHINFO_EXTENSION));
    if (!in_array($ekstensi, $ekstensi_diizinkan, true)) {
        $pesan_error = "Format file ." . $ekstensi . " tidak didukung! Gunakan: " . strtoupper(implode(', ', $ekstensi_diizinkan)) . ".";
        return false;
    }

    if ((int) $berkas['size'] <= 0 || (int) $berkas['size'] > $maks_byte) {
        $batas_mb    = round($maks_byte / (1024 * 1024));
        $pesan_error = "Ukuran file melebihi batas maksimal {$batas_mb} MB.";
        return false;
    }

    if (in_array($ekstensi, ['jpg', 'jpeg', 'png', 'webp'], true) && !@getimagesize($berkas['tmp_name'])) {
        $pesan_error = "File gambar tidak valid atau rusak.";
        return false;
    }

    if (!is_dir('uploads')) {
        mkdir('uploads', 0755, true);
    }

    $nama_dasar = pathinfo($berkas['name'], PATHINFO_FILENAME);
    $nama_dasar = preg_replace('/[^a-zA-Z0-9_-]/', '_', $nama_dasar);
    $nama_dasar = trim(substr($nama_dasar, 0, 40), '_');
    if ($nama_dasar === '') {
        $nama_dasar = 'berkas';
    }

    $nama_tujuan = $awalan . '_' . time() . '_' . $nama_dasar . '.' . $ekstensi;
    if (file_exists('uploads/' . $nama_tujuan)) {
        $nama_tujuan = $awalan . '_' . time() . '_' . mt_rand(10, 99) . '_' . $nama_dasar . '.' . $ekstensi;
    }
    if (!move_uploaded_file($berkas['tmp_name'], 'uploads/' . $nama_tujuan)) {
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

    if ($verifikasi_baru === 'Valid' && $verifikasi_baru !== $verifikasi_lama) {
        $jenis = 'valid';
        $pesan = "Laporan '{$nama_barang}' dinyatakan VALID oleh Admin dan kini tampil di Beranda.";
    } elseif ($verifikasi_baru === 'Tidak Valid' && $verifikasi_baru !== $verifikasi_lama) {
        $jenis = 'tidak_valid';
        $pesan = "Laporan '{$nama_barang}' dinyatakan TIDAK VALID oleh Admin sehingga tidak ditampilkan di Beranda.";
    } elseif ($verifikasi_baru === 'Menunggu' && $verifikasi_baru !== $verifikasi_lama) {
        $jenis = 'status';
        $pesan = "Status verifikasi laporan '{$nama_barang}' diubah Admin menjadi Menunggu Verifikasi.";
    } else {
        $jenis = $apakah_edit ? 'edit' : ($verifikasi_baru === 'Valid' ? 'valid' : ($verifikasi_baru === 'Tidak Valid' ? 'tidak_valid' : 'status'));
        $pesan = "Admin memperbarui laporan '{$nama_barang}' (Status: {$status_baru} | Verifikasi: {$verifikasi_baru}).";
    }

    $catatan = trim((string) ($catatan_admin ?? ''));
    if ($catatan !== '') {
        $pesan .= " Catatan: " . $catatan;
    }

    if (function_exists('mb_strimwidth')) {
        $pesan = mb_strimwidth($pesan, 0, 245, '...', 'UTF-8');
    } elseif (strlen($pesan) > 245) {
        $pesan = substr($pesan, 0, 242) . '...';
    }

    catat_notifikasi($koneksi, $id_target_mhs, $jenis, $pesan, "detail_laporan.php?id=" . (int) $id_laporan);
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
        "SELECT id_notifikasi, jenis, pesan, tautan, waktu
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
?>