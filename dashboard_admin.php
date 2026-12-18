<?php
require_once 'koneksi.php';
wajib_admin();

if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['verifikasi_cepat'])) {
    $id_laporan      = isset($_POST['id_laporan']) ? (int) $_POST['id_laporan'] : 0;
    $verifikasi_baru = isset($_POST['status_verifikasi']) ? trim($_POST['status_verifikasi']) : '';
    $catatan_admin   = isset($_POST['catatan_admin']) ? trim($_POST['catatan_admin']) : '';
    $id_target_mhs   = isset($_POST['id_user_notif']) ? (int) $_POST['id_user_notif'] : 0;

    if ($id_laporan <= 0 || !in_array($verifikasi_baru, ['Valid', 'Tidak Valid'], true)) {
        $_SESSION['gagal'] = "Data verifikasi tidak valid.";
    } elseif ($verifikasi_baru === 'Tidak Valid' && $catatan_admin === '') {
        $_SESSION['gagal'] = "Catatan petugas wajib diisi jika laporan ditandai Tidak Valid.";
    } else {
        $stmt_cek = mysqli_prepare(
            $koneksi,
            "SELECT laporan_barang.nama_barang, laporan_barang.status, laporan_barang.status_verifikasi, pelapor.nim AS nim_pelapor
             FROM laporan_barang
             JOIN pelapor ON laporan_barang.id_pelapor = pelapor.id_pelapor
             WHERE laporan_barang.id_laporan = ?
             LIMIT 1"
        );
        mysqli_stmt_bind_param($stmt_cek, "i", $id_laporan);
        mysqli_stmt_execute($stmt_cek);
        $lap = mysqli_fetch_assoc(mysqli_stmt_get_result($stmt_cek));
        mysqli_stmt_close($stmt_cek);

        if (!$lap) {
            $_SESSION['gagal'] = "Laporan tidak ditemukan.";
        } else {
            $catatan_db = ($catatan_admin !== '') ? $catatan_admin : null;
            $stmt_upd   = mysqli_prepare($koneksi, "UPDATE laporan_barang SET status_verifikasi = ?, catatan_admin = ? WHERE id_laporan = ?");
            mysqli_stmt_bind_param($stmt_upd, "ssi", $verifikasi_baru, $catatan_db, $id_laporan);
            $ok = mysqli_stmt_execute($stmt_upd);
            mysqli_stmt_close($stmt_upd);

            if ($ok) {
                $nama_petugas = trim((string) ($_SESSION['nama'] ?? 'Admin'));
                catat_notifikasi(
                    $koneksi,
                    $_SESSION['id_user'],
                    'status',
                    "Anda ({$nama_petugas}) memverifikasi laporan '" . $lap['nama_barang'] . "' dengan keputusan '{$verifikasi_baru}'. Laporan kini tercatat sesuai hasil pemeriksaan Anda.",
                    "detail_laporan.php?id=" . $id_laporan,
                    "Verifikasi Laporan Selesai — " . $lap['nama_barang']
                );
                $nama_tujuan = kirim_notif_hasil_admin(
                    $koneksi,
                    $id_laporan,
                    $lap['nama_barang'],
                    $verifikasi_baru,
                    $lap['status_verifikasi'] ?? 'Menunggu',
                    $lap['status'] ?? 'Aktif',
                    $catatan_admin,
                    $id_target_mhs,
                    false
                );
                $id_pemilik_usr = cari_id_user_by_nim($koneksi, $lap['nim_pelapor'] ?? '');
                if ($id_pemilik_usr > 0 && $id_pemilik_usr !== $id_target_mhs) {
                    $nama_pem = kirim_notif_hasil_admin(
                        $koneksi,
                        $id_laporan,
                        $lap['nama_barang'],
                        $verifikasi_baru,
                        $lap['status_verifikasi'] ?? 'Menunggu',
                        $lap['status'] ?? 'Aktif',
                        $catatan_admin,
                        $id_pemilik_usr,
                        false
                    );
                    if ($nama_tujuan === '' && $nama_pem !== '') {
                        $nama_tujuan = $nama_pem;
                    }
                }
                $tambahan = $nama_tujuan !== '' ? " dan notifikasi terkirim ke {$nama_tujuan}" : "";
                $_SESSION['sukses'] = "Laporan '" . $lap['nama_barang'] . "' dinyatakan {$verifikasi_baru}{$tambahan}.";
            } else {
                $_SESSION['gagal'] = "Gagal menyimpan status verifikasi.";
            }
        }
    }

    header("Location: dashboard_admin.php");
    exit;
}

$q_total     = mysqli_query($koneksi, "SELECT COUNT(*) AS total FROM laporan_barang");
$total_semua = (int) mysqli_fetch_assoc($q_total)['total'];

$q_menunggu     = mysqli_query($koneksi, "SELECT COUNT(*) AS total FROM laporan_barang WHERE status_verifikasi = 'Menunggu'");
$total_menunggu = (int) mysqli_fetch_assoc($q_menunggu)['total'];

$q_valid     = mysqli_query($koneksi, "SELECT COUNT(*) AS total FROM laporan_barang WHERE status_verifikasi = 'Valid'");
$total_valid = (int) mysqli_fetch_assoc($q_valid)['total'];

$q_hilang     = mysqli_query($koneksi, "SELECT COUNT(*) AS total FROM laporan_barang WHERE tipe = 'Hilang'");
$total_hilang = (int) mysqli_fetch_assoc($q_hilang)['total'];

$q_selesai     = mysqli_query($koneksi, "SELECT COUNT(*) AS total FROM laporan_barang WHERE status = 'Dikembalikan'");
$total_selesai = (int) mysqli_fetch_assoc($q_selesai)['total'];

$q_kategori     = mysqli_query($koneksi, "SELECT COUNT(*) AS total FROM kategori_barang");
$total_kategori = (int) mysqli_fetch_assoc($q_kategori)['total'];

$q_pelapor     = mysqli_query($koneksi, "SELECT COUNT(*) AS total FROM pelapor");
$total_pelapor = (int) mysqli_fetch_assoc($q_pelapor)['total'];

$sql_antrean = "SELECT laporan_barang.*, kategori_barang.nama_kategori,
                       pelapor.nama AS nama_pelapor, pelapor.nim AS nim_pelapor
                FROM laporan_barang
                JOIN kategori_barang ON laporan_barang.id_kategori = kategori_barang.id_kategori
                JOIN pelapor ON laporan_barang.id_pelapor = pelapor.id_pelapor
                WHERE laporan_barang.status_verifikasi = 'Menunggu'
                ORDER BY laporan_barang.id_laporan DESC
                LIMIT 10";
$res_antrean = mysqli_query($koneksi, $sql_antrean);

$pg_admin     = hitung_pagination($total_semua, $_GET['page'] ?? 1, 15);
$batas_admin  = $pg_admin['per_halaman'];
$offset_admin = $pg_admin['offset'];
$sql_terbaru  = "SELECT laporan_barang.*, kategori_barang.nama_kategori,
                        pelapor.nama AS nama_pelapor, pelapor.nim AS nim_pelapor
                 FROM laporan_barang
                 JOIN kategori_barang ON laporan_barang.id_kategori = kategori_barang.id_kategori
                 JOIN pelapor ON laporan_barang.id_pelapor = pelapor.id_pelapor
                 ORDER BY laporan_barang.tanggal DESC, laporan_barang.id_laporan DESC
                 LIMIT ? OFFSET ?";
$stmt_terbaru = mysqli_prepare($koneksi, $sql_terbaru);
mysqli_stmt_bind_param($stmt_terbaru, "ii", $batas_admin, $offset_admin);
mysqli_stmt_execute($stmt_terbaru);
$res_terbaru    = mysqli_stmt_get_result($stmt_terbaru);
$daftar_terbaru = [];
while ($row_item = mysqli_fetch_assoc($res_terbaru)) {
    $daftar_terbaru[] = $row_item;
}
mysqli_stmt_close($stmt_terbaru);

$daftar_mahasiswa = daftar_mahasiswa_notif($koneksi);
$kode_admin       = isset($_SESSION['nim']) && trim($_SESSION['nim']) !== '' ? trim($_SESSION['nim']) : '-';

$judul_halaman = "Dashboard Admin";
require_once 'includes/header.php';
?>

<section
    class="hero-kampus hero-banner hero-admin"
    style="background-image: linear-gradient(100deg, rgba(11, 31, 75, 0.80) 0%, rgba(15, 39, 94, 0.48) 54%, rgba(11, 31, 75, 0.16) 100%), url('assets/img/bg-polibatam.jpg');"
>
    <div class="hero-atas">
        <div>
            <div class="hero-meta">
                <span class="hero-label">Politeknik Negeri Batam</span>
                <span class="hero-label">Kode Admin: <?php echo aman($kode_admin); ?></span>
                <span id="tanggalHariIni" class="hero-tanggal"></span>
            </div>
            <h2 id="sapaanWaktu" data-nama="<?php echo aman($_SESSION['nama']); ?>" data-prefix="Admin ">
                Selamat Datang, Admin <?php echo aman($_SESSION['nama']); ?>
            </h2>
            <p class="hero-subjudul">
                Pusat kendali petugas untuk memverifikasi laporan barang hilang &amp; temuan serta mengekspor rekap resmi kampus.
            </p>
        </div>

        <div class="hero-aksi">
            <a href="tambah_laporan.php" class="btn btn-amber">+ Tambah Laporan</a>
            <a href="export_excel.php" class="btn btn-hijau">Export Excel</a>
            <a href="export_pdf.php" target="_blank" rel="noopener" class="btn btn-merah-solid">Export PDF</a>
        </div>
    </div>

    <div>
        <div class="omni-cari-wrap omni-glow">
            <form method="GET" action="laporan.php" class="omni-cari-pil">
                <span class="omni-ikon">
                    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                        <circle cx="11" cy="11" r="8"></circle>
                        <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                    </svg>
                </span>
                <input
                    type="text"
                    name="q"
                    class="omni-input"
                    placeholder="Cari barang, kategori, lokasi, status, atau nama pelapor..."
                    autocomplete="off"
                >
                <button type="button" class="omni-clear" title="Bersihkan pencarian">&times;</button>
                <button type="submit" class="btn btn-utama omni-submit">Cari</button>
            </form>
            <div class="omni-dropdown"></div>
        </div>

        <div class="baris-chip-cepat">
            <span class="chip-label">Akses Cepat:</span>
            <a href="laporan.php" class="chip-cepat">Semua</a>
            <a href="laporan.php?tipe=Hilang" class="chip-cepat">Hilang</a>
            <a href="laporan.php?tipe=Ditemukan" class="chip-cepat">Ditemukan</a>
            <a href="laporan.php?status=Aktif" class="chip-cepat">Aktif</a>
            <a href="laporan.php?status=Dikembalikan" class="chip-cepat">Dikembalikan</a>
        </div>
    </div>
</section>

<section class="grid-4">
    <div class="kartu-statistik atas-amber">
        <div>
            <div class="statistik-label">Menunggu Verifikasi</div>
            <div class="statistik-angka amber"><?php echo $total_menunggu; ?></div>
            <div class="teks-kecil teks-redup">Perlu dicek Admin</div>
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
            <div class="statistik-label">Terverifikasi Valid</div>
            <div class="statistik-angka"><?php echo $total_valid; ?></div>
            <div class="teks-kecil teks-redup">Tayang di Beranda mahasiswa</div>
        </div>
        <div class="statistik-ikon ikon-biru">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="20 6 9 17 4 12"></polyline>
            </svg>
        </div>
    </div>

    <div class="kartu-statistik atas-merah">
        <div>
            <div class="statistik-label">Barang Hilang</div>
            <div class="statistik-angka merah"><?php echo $total_hilang; ?></div>
            <div class="teks-kecil teks-redup">Laporan kehilangan kampus</div>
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
            <div class="statistik-label">Kasus Selesai</div>
            <div class="statistik-angka hijau"><?php echo $total_selesai; ?></div>
            <div class="teks-kecil teks-redup">Sudah diserahkan ke pemilik</div>
        </div>
        <div class="statistik-ikon ikon-hijau">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
                <polyline points="22 4 12 14.01 9 11.01"></polyline>
            </svg>
        </div>
    </div>
</section>

<section class="grid-4 mb-3">
    <a href="laporan.php" class="kartu-akses-admin">
        <div class="akses-ikon ikon-biru">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <rect x="3" y="3" width="7" height="7"></rect>
                <rect x="14" y="3" width="7" height="7"></rect>
                <rect x="14" y="14" width="7" height="7"></rect>
                <rect x="3" y="14" width="7" height="7"></rect>
            </svg>
        </div>
        <div>
            <div class="teks-tebal">Kelola Semua Laporan</div>
            <div class="teks-kecil teks-redup"><?php echo $total_semua; ?> data di katalog kampus</div>
        </div>
    </a>

    <a href="kategori.php" class="kartu-akses-admin">
        <div class="akses-ikon ikon-hijau">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"></path>
                <line x1="7" y1="7" x2="7.01" y2="7"></line>
            </svg>
        </div>
        <div>
            <div class="teks-tebal">Master Kategori Barang</div>
            <div class="teks-kecil teks-redup"><?php echo $total_kategori; ?> kategori terdaftar</div>
        </div>
    </a>

    <a href="pelapor.php" class="kartu-akses-admin">
        <div class="akses-ikon ikon-merah">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                <circle cx="9" cy="7" r="4"></circle>
                <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
                <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
            </svg>
        </div>
        <div>
            <div class="teks-tebal">Data Master Pelapor</div>
            <div class="teks-kecil teks-redup"><?php echo $total_pelapor; ?> pelapor tercatat</div>
        </div>
    </a>

    <a href="rekap.php" class="kartu-akses-admin">
        <div class="akses-ikon ikon-amber">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <line x1="18" y1="20" x2="18" y2="10"></line>
                <line x1="12" y1="20" x2="12" y2="4"></line>
                <line x1="6" y1="20" x2="6" y2="14"></line>
            </svg>
        </div>
        <div>
            <div class="teks-tebal">Rekap &amp; Ekspor</div>
            <div class="teks-kecil teks-redup">Ringkasan data &amp; cetak resmi</div>
        </div>
    </a>
</section>

<section id="antreanVerifikasi" class="kartu">
    <div class="kartu-header">
        <div>
            <h3 class="kartu-judul">Antrean Konfirmasi &amp; Verifikasi Laporan Mahasiswa</h3>
            <span class="teks-kecil teks-redup">Cek ulang laporan baru sebelum ditayangkan di halaman Beranda mahasiswa</span>
        </div>
        <span class="badge <?php echo $total_menunggu > 0 ? 'badge-menunggu' : 'badge-valid'; ?> angka-tabular">
            <?php echo $total_menunggu; ?> Menunggu
        </span>
    </div>

    <?php if (mysqli_num_rows($res_antrean) === 0): ?>
        <div class="kartu-body">
            <div class="kotak-verifikasi valid mb-0">
                Semua laporan mahasiswa sudah diverifikasi Admin. Tidak ada antrean menunggu saat ini.
            </div>
        </div>
    <?php else: ?>
        <div class="tabel-responsif">
            <table class="tabel-data">
                <thead>
                    <tr>
                        <th>Barang &amp; Ciri</th>
                        <th>Pelapor</th>
                        <th>Kirim Notif &amp; Catatan Admin</th>
                        <th class="teks-kanan">Keputusan Admin</th>
                    </tr>
                </thead>
                <tbody>
                    <?php while ($antre = mysqli_fetch_assoc($res_antrean)): ?>
                        <?php
                        $info_kat_a   = katalog_kategori_info($antre['nama_kategori']);
                        $jalur_foto_a = tampilkan_foto_barang($antre['foto'] ?? '');
                        $id_pel_akun  = cari_id_user_by_nim($koneksi, $antre['nim_pelapor']);
                        $id_form      = (int) $antre['id_laporan'];
                        ?>
                        <tr>
                            <td>
                                <div class="tabel-item-wrap">
                                    <?php if (!empty($jalur_foto_a)): ?>
                                        <img src="<?php echo aman($jalur_foto_a); ?>" alt="<?php echo aman($antre['nama_barang']); ?>" class="tabel-thumb" loading="lazy" decoding="async" onerror="tanganiGambarRusak(this)">
                                    <?php else: ?>
                                        <span class="tabel-thumb-ikon <?php echo $info_kat_a['kelas']; ?>"><?php echo $info_kat_a['svg']; ?></span>
                                    <?php endif; ?>
                                    <div>
                                        <div class="teks-tebal">
                                            <a href="detail_laporan.php?id=<?php echo $id_form; ?>"><?php echo aman($antre['nama_barang']); ?></a>
                                        </div>
                                        <div class="teks-kecil teks-redup">
                                            <?php echo aman($antre['tipe'] . ' · ' . $antre['nama_kategori'] . ' · ' . $antre['lokasi']); ?>
                                        </div>
                                        <div class="teks-kecil teks-redup"><?php echo aman(format_tanggal_indo($antre['tanggal'])); ?></div>
                                    </div>
                                </div>
                            </td>
                            <td class="teks-kecil">
                                <div class="teks-tebal"><?php echo aman($antre['nama_pelapor']); ?></div>
                                <div class="teks-redup angka-tabular"><?php echo aman($antre['nim_pelapor']); ?></div>
                            </td>
                            <td>
                                <form id="formVerif<?php echo $id_form; ?>" method="POST" action="dashboard_admin.php" class="form-verifikasi-mini" onsubmit="return validasiVerifCepat(this, event)">
                                    <input type="hidden" name="verifikasi_cepat" value="1">
                                    <input type="hidden" name="id_laporan" value="<?php echo $id_form; ?>">
                                    <select name="id_user_notif" class="form-select form-select-mini" title="Mahasiswa penerima notifikasi">
                                        <option value="0">-- Tanpa Notif --</option>
                                        <?php foreach ($daftar_mahasiswa as $mhs): ?>
                                            <option value="<?php echo (int) $mhs['id_user']; ?>" <?php echo $id_pel_akun === (int) $mhs['id_user'] ? 'selected' : ''; ?>>
                                                <?php echo aman($mhs['nama'] . ' (' . $mhs['nim'] . ')'); ?>
                                            </option>
                                        <?php endforeach; ?>
                                    </select>
                                    <input type="text" name="catatan_admin" class="form-input form-input-mini" maxlength="255" placeholder="Wajib diisi jika ditandai Tidak Valid...">
                                </form>
                            </td>
                            <td class="teks-kanan tanpa-putus">
                                <button type="submit" form="formVerif<?php echo $id_form; ?>" name="status_verifikasi" value="Valid" class="btn btn-hijau btn-kecil btn-pil">Valid</button>
                                <button type="submit" form="formVerif<?php echo $id_form; ?>" name="status_verifikasi" value="Tidak Valid" class="btn btn-merah-solid btn-kecil btn-pil">Tidak Valid</button>
                                <a href="detail_laporan.php?id=<?php echo $id_form; ?>" class="btn btn-sekunder btn-kecil btn-pil">Cek Detail</a>
                            </td>
                        </tr>
                    <?php endwhile; ?>
                </tbody>
            </table>
        </div>
    <?php endif; ?>
</section>

<section id="laporanTerbaruAdmin" class="kartu mb-0">
    <div class="kartu-header">
        <div>
            <h3 class="kartu-judul">Semua Laporan &amp; Status Publikasi</h3>
            <span class="teks-kecil teks-redup">Menampilkan <?php echo (int) $pg_admin['per_halaman']; ?> laporan per halaman untuk pemeriksaan verifikasi, status, dan tindak lanjut petugas</span>
        </div>
        <a href="laporan.php" class="btn btn-sekunder btn-kecil btn-pil">Kelola Semua Laporan &rarr;</a>
    </div>

    <?php if (count($daftar_terbaru) === 0): ?>
        <div class="kotak-kosong">
            <div class="ikon-kosong">
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <circle cx="11" cy="11" r="8"></circle>
                    <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                </svg>
            </div>
            <h3>Data tidak ditemukan</h3>
        </div>
    <?php else: ?>
        <div class="tabel-responsif">
            <table class="tabel-data">
                <thead>
                    <tr>
                        <th>Barang</th>
                        <th>Tipe</th>
                        <th>Lokasi &amp; Tanggal</th>
                        <th>Pelapor</th>
                        <th>Verifikasi</th>
                        <th>Status</th>
                        <th class="teks-kanan">Aksi Petugas</th>
                    </tr>
                </thead>
                <tbody>
                    <?php foreach ($daftar_terbaru as $baris): ?>
                        <?php
                        $info_kat   = katalog_kategori_info($baris['nama_kategori']);
                        $jalur_foto = tampilkan_foto_barang($baris['foto'] ?? '');
                        ?>
                        <tr>
                            <td>
                                <div class="tabel-item-wrap">
                                    <?php if (!empty($jalur_foto)): ?>
                                        <img src="<?php echo aman($jalur_foto); ?>" alt="<?php echo aman($baris['nama_barang']); ?>" class="tabel-thumb" loading="lazy" decoding="async" onerror="tanganiGambarRusak(this)">
                                    <?php else: ?>
                                        <span class="tabel-thumb-ikon <?php echo $info_kat['kelas']; ?>"><?php echo $info_kat['svg']; ?></span>
                                    <?php endif; ?>
                                    <div>
                                        <div class="teks-tebal"><?php echo aman($baris['nama_barang']); ?></div>
                                        <div class="teks-kecil teks-redup"><?php echo aman($baris['nama_kategori']); ?></div>
                                    </div>
                                </div>
                            </td>
                            <td><?php echo badge_tipe($baris['tipe']); ?></td>
                            <td class="teks-kecil">
                                <div class="teks-tebal"><?php echo aman($baris['lokasi']); ?></div>
                                <div class="teks-redup angka-tabular"><?php echo aman(format_tanggal_indo($baris['tanggal'])); ?></div>
                            </td>
                            <td class="teks-kecil">
                                <div class="teks-tebal"><?php echo aman($baris['nama_pelapor']); ?></div>
                                <div class="teks-redup"><?php echo aman($baris['nim_pelapor']); ?></div>
                            </td>
                            <td><?php echo badge_verifikasi($baris['status_verifikasi'] ?? 'Valid'); ?></td>
                            <td><?php echo badge_status($baris['status']); ?></td>
                            <td class="teks-kanan tanpa-putus">
                                <a href="detail_laporan.php?id=<?php echo (int) $baris['id_laporan']; ?>" class="btn btn-utama btn-kecil btn-pil">Detail / Ubah Status</a>
                                <a href="edit_laporan.php?id=<?php echo (int) $baris['id_laporan']; ?>" class="btn btn-edit btn-kecil btn-pil">Edit</a>
                                <form
                                    method="POST"
                                    action="laporan.php"
                                    class="form-inline"
                                    onsubmit="return konfirmasiHapusForm(this, 'Yakin ingin menghapus data ini?')"
                                >
                                    <input type="hidden" name="aksi" value="hapus">
                                    <input type="hidden" name="id" value="<?php echo (int) $baris['id_laporan']; ?>">
                                    <input type="hidden" name="kembali" value="dashboard_admin.php">
                                    <button type="submit" class="btn btn-bahaya btn-kecil btn-pil">Hapus</button>
                                </form>
                            </td>
                        </tr>
                    <?php endforeach; ?>
                </tbody>
            </table>
        </div>

        <?php echo render_pagination($pg_admin, 'dashboard_admin.php', [], 'laporan', 'laporanTerbaruAdmin'); ?>
    <?php endif; ?>
</section>

<?php require_once 'includes/footer.php'; ?>
