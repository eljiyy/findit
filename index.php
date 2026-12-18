<?php
require_once 'koneksi.php';
cek_login();

if (isset($_SESSION['role']) && $_SESSION['role'] === 'admin') {
    header("Location: dashboard_admin.php");
    exit;
}

$is_admin = false;
$nim_user = isset($_SESSION['nim']) ? $_SESSION['nim'] : '';
$id_user  = (int) $_SESSION['id_user'];

// beranda mahasiswa hanya menghitung dan menampilkan laporan yang sudah terverifikasi Valid oleh Admin
$q_aktif     = mysqli_query($koneksi, "SELECT COUNT(*) AS total FROM laporan_barang WHERE status_verifikasi = 'Valid' AND status = 'Aktif'");
$total_aktif = mysqli_fetch_assoc($q_aktif)['total'];

$q_hilang     = mysqli_query($koneksi, "SELECT COUNT(*) AS total FROM laporan_barang WHERE status_verifikasi = 'Valid' AND tipe = 'Hilang'");
$total_hilang = mysqli_fetch_assoc($q_hilang)['total'];

$q_ditemukan     = mysqli_query($koneksi, "SELECT COUNT(*) AS total FROM laporan_barang WHERE status_verifikasi = 'Valid' AND tipe = 'Ditemukan'");
$total_ditemukan = mysqli_fetch_assoc($q_ditemukan)['total'];

$q_selesai     = mysqli_query($koneksi, "SELECT COUNT(*) AS total FROM laporan_barang WHERE status_verifikasi = 'Valid' AND status = 'Dikembalikan'");
$total_selesai = mysqli_fetch_assoc($q_selesai)['total'];

$notif_admin_mhs = ambil_notif_verifikasi($koneksi, $id_user);

// beranda utama khusus menampilkan laporan terverifikasi 3 hari terakhir
$batas_3_hari = date('Y-m-d', strtotime('-3 days'));
$sql_count_3  = "SELECT COUNT(*) AS total
                 FROM laporan_barang
                 WHERE status_verifikasi = 'Valid'
                   AND tanggal >= ?";
$stmt_cnt_3   = mysqli_prepare($koneksi, $sql_count_3);
mysqli_stmt_bind_param($stmt_cnt_3, "s", $batas_3_hari);
mysqli_stmt_execute($stmt_cnt_3);
$total_3_hari = (int) (mysqli_fetch_assoc(mysqli_stmt_get_result($stmt_cnt_3))['total'] ?? 0);
mysqli_stmt_close($stmt_cnt_3);

$pg_beranda   = hitung_pagination($total_3_hari, $_GET['page'] ?? 1, 9);
$sql_terbaru  = "SELECT laporan_barang.*, kategori_barang.nama_kategori,
                        pelapor.nama AS nama_pelapor, pelapor.nim AS nim_pelapor
                 FROM laporan_barang
                 JOIN kategori_barang ON laporan_barang.id_kategori = kategori_barang.id_kategori
                 JOIN pelapor ON laporan_barang.id_pelapor = pelapor.id_pelapor
                 WHERE laporan_barang.status_verifikasi = 'Valid'
                   AND laporan_barang.tanggal >= ?
                 ORDER BY laporan_barang.tanggal DESC, laporan_barang.id_laporan DESC
                 LIMIT ? OFFSET ?";
$stmt_terbaru = mysqli_prepare($koneksi, $sql_terbaru);
$batas_hal    = $pg_beranda['per_halaman'];
$offset_hal   = $pg_beranda['offset'];
mysqli_stmt_bind_param($stmt_terbaru, "sii", $batas_3_hari, $batas_hal, $offset_hal);
mysqli_stmt_execute($stmt_terbaru);
$res_terbaru = mysqli_stmt_get_result($stmt_terbaru);

$daftar_terbaru = [];
while ($row_item = mysqli_fetch_assoc($res_terbaru)) {
    $daftar_terbaru[] = $row_item;
}
mysqli_stmt_close($stmt_terbaru);

$judul_halaman = "Beranda";
require_once 'includes/header.php';
?>

<section
    class="hero-kampus hero-banner"
    style="background-image: linear-gradient(100deg, rgba(11, 31, 75, 0.78) 0%, rgba(15, 39, 94, 0.45) 54%, rgba(11, 31, 75, 0.14) 100%), url('assets/img/bg-polibatam.jpg');"
>
    <div class="hero-atas">
        <div>
            <div class="hero-meta">
                <span class="hero-label">Politeknik Negeri Batam</span>
                <span id="tanggalHariIni" class="hero-tanggal"></span>
            </div>
            <h2 id="sapaanWaktu" data-nama="<?php echo aman($_SESSION['nama']); ?>">
                Selamat Datang, <?php echo aman($_SESSION['nama']); ?>
            </h2>
            <p class="hero-subjudul">
                Temukan kembali barang hilang atau bantu kembalikan barang temuan di seluruh area kampus Polibatam.
            </p>
        </div>
        <a href="tambah_laporan.php" class="btn btn-amber">+ Buat Laporan Baru</a>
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
                    placeholder="Cari apa saja... (contoh: KTM, Kantin, PCX, Elektronik, Yusuf)"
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

<?php if (count($notif_admin_mhs) > 0): ?>
    <section class="kartu panel-notif-verifikasi">
        <div class="notif-panel-header">
            <span class="notif-panel-judul">Notifikasi</span>
            <div class="notif-header-aksi">
                <a href="baca_notifikasi.php?semua=1" class="notif-aksi-teks">Tandai semua dibaca</a>
                <a href="notifikasi.php" class="notif-aksi-teks">Lihat semua</a>
            </div>
        </div>
        <div class="notif-halaman-daftar">
            <?php foreach ($notif_admin_mhs as $nm): ?>
                <?php $isi_nm = pecah_isi_notifikasi($nm); ?>
                <div class="notif-item belum-dibaca">
                    <div class="notif-judul"><?php echo aman($isi_nm['judul']); ?></div>
                    <div class="notif-detail"><?php echo aman($isi_nm['detail']); ?></div>
                    <div class="notif-meta-baris">
                        <span class="notif-waktu"><?php echo aman(waktu_relatif($nm['waktu'])); ?></span>
                        <a href="baca_notifikasi.php?id=<?php echo (int) $nm['id_notifikasi']; ?>" class="notif-link-detail">Lihat detail notifikasi</a>
                    </div>
                </div>
            <?php endforeach; ?>
        </div>
    </section>
<?php endif; ?>

<section class="grid-4">
    <div class="kartu-statistik atas-amber">
        <div>
            <div class="statistik-label">Total Laporan Aktif</div>
            <div class="statistik-angka amber"><?php echo (int) $total_aktif; ?></div>
            <div class="teks-kecil teks-redup">Masih dalam proses</div>
        </div>
        <div class="statistik-ikon ikon-amber">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="12" r="10"></circle>
                <polyline points="12 6 12 12 16 14"></polyline>
            </svg>
        </div>
    </div>

    <div class="kartu-statistik atas-merah">
        <div>
            <div class="statistik-label">Barang Hilang</div>
            <div class="statistik-angka merah"><?php echo (int) $total_hilang; ?></div>
            <div class="teks-kecil teks-redup">Total laporan kehilangan</div>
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
            <div class="statistik-label">Barang Ditemukan</div>
            <div class="statistik-angka hijau"><?php echo (int) $total_ditemukan; ?></div>
            <div class="teks-kecil teks-redup">Total laporan temuan</div>
        </div>
        <div class="statistik-ikon ikon-hijau">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path>
                <polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline>
                <line x1="12" y1="22.08" x2="12" y2="12"></line>
            </svg>
        </div>
    </div>

    <div class="kartu-statistik atas-biru">
        <div>
            <div class="statistik-label">Kasus Selesai</div>
            <div class="statistik-angka biru"><?php echo (int) $total_selesai; ?></div>
            <div class="teks-kecil teks-redup">Berstatus Dikembalikan</div>
        </div>
        <div class="statistik-ikon ikon-biru">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
                <polyline points="22 4 12 14.01 9 11.01"></polyline>
            </svg>
        </div>
    </div>
</section>

<section class="kartu mb-0">
    <div class="kartu-header">
        <div>
            <h3 class="kartu-judul">Laporan Terbaru (3 Hari Terakhir)</h3>
            <span class="teks-kecil teks-redup">
                Menampilkan laporan terverifikasi dalam 3 hari terakhir (<?php echo (int) $total_3_hari; ?> laporan). Data yang lebih lama tersedia di halaman Laporan Lengkap.
            </span>
        </div>
        <a href="laporan.php" class="btn btn-sekunder btn-kecil btn-pil">Lihat Semua Laporan (Arsip Lengkap) &rarr;</a>
    </div>

    <?php if (count($daftar_terbaru) === 0): ?>
        <div class="kotak-kosong">
            <div class="ikon-kosong">
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <circle cx="11" cy="11" r="8"></circle>
                    <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                </svg>
            </div>
            <h3>Belum ada laporan baru dalam 3 hari terakhir.</h3>
            <p class="teks-redup teks-kecil mb-3">
                Laporan yang berusia lebih dari 3 hari tidak ditampilkan di Beranda dan tersimpan di halaman Laporan Lengkap.
            </p>
            <div class="grup-tombol" style="justify-content: center;">
                <a href="laporan.php" class="btn btn-sekunder btn-kecil btn-pil">Lihat Laporan Sebelumnya</a>
                <a href="tambah_laporan.php" class="btn btn-utama btn-kecil btn-pil">+ Buat Laporan Baru</a>
            </div>
        </div>
    <?php else: ?>
        <div class="wadah-katalog">
            <div class="grid-katalog">
                <?php foreach ($daftar_terbaru as $baris): ?>
                    <?php
                    $info_kat    = katalog_kategori_info($baris['nama_kategori']);
                    $jalur_foto  = tampilkan_foto_barang($baris['foto'] ?? '');
                    $is_pemilik  = ($nim_user !== '' && $baris['nim_pelapor'] === $nim_user);
                    $boleh_edit  = $is_admin || ($is_pemilik && ($baris['status_verifikasi'] ?? 'Valid') === 'Tidak Valid');
                    $boleh_hapus = $is_admin || $is_pemilik;
                    ?>
                    <article class="kartu-produk">
                        <div class="produk-thumb <?php echo !empty($jalur_foto) ? 'punya-foto' : $info_kat['kelas']; ?>">
                            <div class="produk-badge-kiri"><?php echo badge_tipe($baris['tipe']); ?></div>
                            <div class="produk-badge-kanan"><?php echo badge_status($baris['status']); ?></div>
                            <?php if (!empty($jalur_foto)): ?>
                                <img src="<?php echo aman($jalur_foto); ?>" alt="<?php echo aman($baris['nama_barang']); ?>" class="produk-foto" loading="lazy" decoding="async" onerror="tanganiGambarRusak(this)">
                            <?php else: ?>
                                <div class="produk-ikon"><?php echo $info_kat['svg']; ?></div>
                            <?php endif; ?>
                        </div>

                        <div class="produk-body">
                            <div class="produk-kategori"><?php echo aman($baris['nama_kategori']); ?></div>
                            <h4 class="produk-judul"><?php echo aman($baris['nama_barang']); ?></h4>
                            <p class="produk-deskripsi"><?php echo aman($baris['ciri']); ?></p>

                            <div class="produk-meta">
                                <div class="produk-meta-baris">
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                        <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
                                        <circle cx="12" cy="10" r="3"></circle>
                                    </svg>
                                    <span><?php echo aman($baris['lokasi']); ?></span>
                                </div>
                                <div class="produk-meta-baris">
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                        <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                                        <line x1="16" y1="2" x2="16" y2="6"></line>
                                        <line x1="8" y1="2" x2="8" y2="6"></line>
                                        <line x1="3" y1="10" x2="21" y2="10"></line>
                                    </svg>
                                    <span class="angka-tabular"><?php echo aman(format_tanggal_indo($baris['tanggal'])); ?></span>
                                </div>
                            </div>
                        </div>

                        <div class="produk-footer">
                            <span class="produk-pelapor"><?php echo aman($baris['nama_pelapor']); ?></span>
                            <div class="produk-aksi">
                                <?php if ($boleh_edit): ?>
                                    <a href="edit_laporan.php?id=<?php echo (int) $baris['id_laporan']; ?>" class="btn-ikon btn-edit" title="<?php echo $is_admin ? 'Edit Laporan' : 'Perbaiki Laporan'; ?>">
                                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                            <path d="M12 20h9"></path>
                                            <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path>
                                        </svg>
                                    </a>
                                <?php endif; ?>
                                <?php if ($boleh_hapus): ?>
                                    <form
                                        method="POST"
                                        action="laporan.php"
                                        class="form-inline"
                                        onsubmit="return konfirmasiHapusForm(this, 'Yakin ingin menghapus data ini?')"
                                    >
                                        <input type="hidden" name="aksi" value="hapus">
                                        <input type="hidden" name="id" value="<?php echo (int) $baris['id_laporan']; ?>">
                                        <input type="hidden" name="kembali" value="index.php">
                                        <button type="submit" class="btn-ikon btn-bahaya" title="Hapus Laporan">
                                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                                <polyline points="3 6 5 6 21 6"></polyline>
                                                <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>
                                            </svg>
                                        </button>
                                    </form>
                                <?php endif; ?>
                                <a href="detail_laporan.php?id=<?php echo (int) $baris['id_laporan']; ?>" class="btn btn-utama btn-kecil btn-pil">Lihat Detail</a>
                            </div>
                        </div>
                    </article>
                <?php endforeach; ?>
            </div>
        </div>

        <?php if ($pg_beranda['total_halaman'] > 1): ?>
            <?php echo render_pagination($pg_beranda, 'index.php', [], 'laporan terbaru'); ?>
        <?php endif; ?>

        <div class="beranda-footer-arsip">
            <a href="laporan.php" class="btn btn-utama btn-pil">Lihat Semua Laporan (Arsip Lengkap) &rarr;</a>
        </div>
    <?php endif; ?>
</section>

<?php require_once 'includes/footer.php'; ?>