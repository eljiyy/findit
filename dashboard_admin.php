<?php
require_once 'koneksi.php';
wajib_admin();

$q_total     = mysqli_query($koneksi, "SELECT COUNT(*) AS total FROM laporan_barang");
$total_semua = (int) mysqli_fetch_assoc($q_total)['total'];

$q_hilang     = mysqli_query($koneksi, "SELECT COUNT(*) AS total FROM laporan_barang WHERE tipe = 'Hilang'");
$total_hilang = (int) mysqli_fetch_assoc($q_hilang)['total'];

$q_ditemukan     = mysqli_query($koneksi, "SELECT COUNT(*) AS total FROM laporan_barang WHERE tipe = 'Ditemukan'");
$total_ditemukan = (int) mysqli_fetch_assoc($q_ditemukan)['total'];

$q_selesai     = mysqli_query($koneksi, "SELECT COUNT(*) AS total FROM laporan_barang WHERE status = 'Dikembalikan'");
$total_selesai = (int) mysqli_fetch_assoc($q_selesai)['total'];

$q_kategori     = mysqli_query($koneksi, "SELECT COUNT(*) AS total FROM kategori_barang");
$total_kategori = (int) mysqli_fetch_assoc($q_kategori)['total'];

$q_pelapor     = mysqli_query($koneksi, "SELECT COUNT(*) AS total FROM pelapor");
$total_pelapor = (int) mysqli_fetch_assoc($q_pelapor)['total'];

$sql_terbaru = "SELECT laporan_barang.*, kategori_barang.nama_kategori,
                       pelapor.nama AS nama_pelapor, pelapor.nim AS nim_pelapor
                FROM laporan_barang
                JOIN kategori_barang ON laporan_barang.id_kategori = kategori_barang.id_kategori
                JOIN pelapor ON laporan_barang.id_pelapor = pelapor.id_pelapor
                ORDER BY laporan_barang.tanggal DESC, laporan_barang.id_laporan DESC
                LIMIT 8";
$res_terbaru = mysqli_query($koneksi, $sql_terbaru);

$kode_admin = isset($_SESSION['nim']) && trim($_SESSION['nim']) !== '' ? trim($_SESSION['nim']) : '-';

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
    <div class="kartu-statistik atas-biru">
        <div>
            <div class="statistik-label">Total Laporan</div>
            <div class="statistik-angka"><?php echo $total_semua; ?></div>
            <div class="teks-kecil teks-redup">Seluruh laporan tercatat</div>
        </div>
        <div class="statistik-ikon ikon-biru">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                <polyline points="14 2 14 8 20 8"></polyline>
                <line x1="16" y1="13" x2="8" y2="13"></line>
                <line x1="16" y1="17" x2="8" y2="17"></line>
            </svg>
        </div>
    </div>

    <div class="kartu-statistik atas-merah">
        <div>
            <div class="statistik-label">Barang Hilang</div>
            <div class="statistik-angka"><?php echo $total_hilang; ?></div>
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
            <div class="statistik-label">Barang Ditemukan</div>
            <div class="statistik-angka"><?php echo $total_ditemukan; ?></div>
            <div class="teks-kecil teks-redup">Laporan temuan di Pos</div>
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
            <div class="statistik-label">Kasus Selesai (Dikembalikan)</div>
            <div class="statistik-angka"><?php echo $total_selesai; ?></div>
            <div class="teks-kecil teks-redup">Sudah diserahkan ke pemilik</div>
        </div>
        <div class="statistik-ikon ikon-amber">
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

<section class="kartu mb-0">
    <div class="kartu-header">
        <div>
            <h3 class="kartu-judul">Tabel Verifikasi &amp; Laporan Terbaru</h3>
            <span class="teks-kecil teks-redup">Menampilkan 8 laporan terbaru untuk pemeriksaan status dan tindak lanjut petugas</span>
        </div>
        <a href="laporan.php" class="btn btn-sekunder btn-kecil btn-pil">Kelola Semua Laporan &rarr;</a>
    </div>

    <?php if (mysqli_num_rows($res_terbaru) === 0): ?>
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
                        <th>Status</th>
                        <th class="teks-kanan">Aksi Petugas</th>
                    </tr>
                </thead>
                <tbody>
                    <?php while ($baris = mysqli_fetch_assoc($res_terbaru)): ?>
                        <?php
                        $info_kat   = katalog_kategori_info($baris['nama_kategori']);
                        $jalur_foto = tampilkan_foto_barang($baris['foto'] ?? '');
                        ?>
                        <tr>
                            <td>
                                <div class="tabel-item-wrap">
                                    <?php if (!empty($jalur_foto)): ?>
                                        <img src="<?php echo aman($jalur_foto); ?>" alt="<?php echo aman($baris['nama_barang']); ?>" class="tabel-thumb" loading="lazy">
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
                            <td><?php echo badge_status($baris['status']); ?></td>
                            <td class="teks-kanan tanpa-putus">
                                <a href="detail_laporan.php?id=<?php echo (int) $baris['id_laporan']; ?>" class="btn btn-utama btn-kecil btn-pil">Detail / Ubah Status</a>
                                <a href="edit_laporan.php?id=<?php echo (int) $baris['id_laporan']; ?>" class="btn btn-edit btn-kecil btn-pil">Edit</a>
                                <a
                                    href="laporan.php?aksi=hapus&id=<?php echo (int) $baris['id_laporan']; ?>"
                                    class="btn btn-bahaya btn-kecil btn-pil"
                                    onclick="return konfirmasiHapus(this, 'Yakin ingin menghapus data ini?')"
                                >Hapus</a>
                            </td>
                        </tr>
                    <?php endwhile; ?>
                </tbody>
            </table>
        </div>
    <?php endif; ?>
</section>

<?php require_once 'includes/footer.php'; ?>
