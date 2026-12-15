<?php
// ============================================================================
// FILE: index.php
// Fungsi: Halaman Beranda — Pencarian Cepat, 4 Kartu Statistik SQL COUNT(*),
//         dan Tabel 8 Laporan Terbaru.
// ============================================================================

require_once 'koneksi.php';
cek_login();

// 1. Hitung jumlah data dari database untuk 4 kartu statistik
$q_aktif     = mysqli_query($koneksi, "SELECT COUNT(*) AS total FROM laporan_barang WHERE status = 'Aktif'");
$data_aktif  = mysqli_fetch_assoc($q_aktif);
$total_aktif = $data_aktif['total'];

$q_hilang     = mysqli_query($koneksi, "SELECT COUNT(*) AS total FROM laporan_barang WHERE tipe = 'Hilang'");
$data_hilang  = mysqli_fetch_assoc($q_hilang);
$total_hilang = $data_hilang['total'];

$q_ditemukan     = mysqli_query($koneksi, "SELECT COUNT(*) AS total FROM laporan_barang WHERE tipe = 'Ditemukan'");
$data_ditemukan  = mysqli_fetch_assoc($q_ditemukan);
$total_ditemukan = $data_ditemukan['total'];

$q_selesai     = mysqli_query($koneksi, "SELECT COUNT(*) AS total FROM laporan_barang WHERE status = 'Dikembalikan'");
$data_selesai  = mysqli_fetch_assoc($q_selesai);
$total_selesai = $data_selesai['total'];

// 2. Ambil daftar lokasi unik untuk dropdown pencarian
$q_lokasi = mysqli_query($koneksi, "SELECT DISTINCT lokasi FROM laporan_barang ORDER BY lokasi ASC");

// 3. Ambil 8 laporan terbaru menggunakan SQL JOIN dengan tabel kategori_barang
$sql_terbaru = "SELECT laporan_barang.*, kategori_barang.nama_kategori
                FROM laporan_barang
                JOIN kategori_barang ON laporan_barang.id_kategori = kategori_barang.id_kategori
                ORDER BY laporan_barang.tanggal DESC, laporan_barang.id_laporan DESC
                LIMIT 8";
$res_terbaru = mysqli_query($koneksi, $sql_terbaru);

$judul_halaman = "Beranda";
require_once 'includes/header.php';
?>

<section class="kartu">
    <div class="kartu-body">
        <div class="header-halaman mb-2">
            <div>
                <h2>Portal Temuan &amp; Kehilangan Barang Kampus</h2>
                <p class="subjudul">
                    Cari barang hilang atau laporkan barang temuan di lingkungan Politeknik Negeri Batam.
                </p>
            </div>
            <a href="tambah_laporan.php" class="btn btn-utama">+ Buat Laporan Baru</a>
        </div>

        <!-- Form Pencarian Cepat menuju halaman laporan.php -->
        <form method="GET" action="laporan.php" class="baris-cari-beranda">
            <input
                type="text"
                name="kata_kunci"
                class="form-input"
                placeholder="Cari nama barang atau ciri-ciri (contoh: KTM, Kunci, Tumbler)..."
            >
            <select name="tipe" class="form-select">
                <option value="">Semua Tipe</option>
                <option value="Hilang">Barang Hilang</option>
                <option value="Ditemukan">Barang Ditemukan</option>
            </select>
            <select name="lokasi" class="form-select">
                <option value="">Semua Lokasi Kampus</option>
                <?php while ($lok = mysqli_fetch_assoc($q_lokasi)): ?>
                    <option value="<?php echo aman($lok['lokasi']); ?>">
                        <?php echo aman($lok['lokasi']); ?>
                    </option>
                <?php endwhile; ?>
            </select>
            <button type="submit" class="btn btn-gelap">Cari Barang</button>
        </form>
    </div>
</section>

<!-- 4 Kartu Ringkasan Statistik dari Database -->
<section class="grid-4">
    <div class="kartu-statistik tepi-amber">
        <div class="statistik-label">Total Laporan Aktif</div>
        <div class="statistik-angka"><?php echo (int) $total_aktif; ?></div>
        <div class="teks-kecil teks-redup">Masih dalam proses</div>
    </div>

    <div class="kartu-statistik tepi-merah">
        <div class="statistik-label">Barang Hilang</div>
        <div class="statistik-angka merah"><?php echo (int) $total_hilang; ?></div>
        <div class="teks-kecil teks-redup">Total laporan kehilangan</div>
    </div>

    <div class="kartu-statistik tepi-hijau">
        <div class="statistik-label">Barang Ditemukan</div>
        <div class="statistik-angka hijau"><?php echo (int) $total_ditemukan; ?></div>
        <div class="teks-kecil teks-redup">Total laporan temuan</div>
    </div>

    <div class="kartu-statistik tepi-biru">
        <div class="statistik-label">Kasus Selesai</div>
        <div class="statistik-angka biru"><?php echo (int) $total_selesai; ?></div>
        <div class="teks-kecil teks-redup">Berstatus Dikembalikan</div>
    </div>
</section>

<!-- Tabel 8 Laporan Terbaru -->
<section class="kartu">
    <div class="kartu-header">
        <h3 class="kartu-judul">8 Laporan Terbaru</h3>
        <a href="laporan.php" class="btn btn-sekunder btn-kecil">Lihat Semua Laporan &rarr;</a>
    </div>
    <div class="tabel-responsif">
        <table class="tabel-data">
            <thead>
                <tr>
                    <th>Tanggal</th>
                    <th>Tipe</th>
                    <th>Nama Barang</th>
                    <th>Kategori</th>
                    <th>Lokasi</th>
                    <th>Status</th>
                    <th class="teks-kanan">Aksi</th>
                </tr>
            </thead>
            <tbody>
                <?php if (mysqli_num_rows($res_terbaru) === 0): ?>
                    <tr>
                        <td colspan="7" class="teks-tengah teks-redup">Data tidak ditemukan</td>
                    </tr>
                <?php else: ?>
                    <?php while ($row = mysqli_fetch_assoc($res_terbaru)): ?>
                        <tr>
                            <td class="tanpa-putus teks-kecil"><?php echo aman(format_tanggal_indo($row['tanggal'])); ?></td>
                            <td><?php echo badge_tipe($row['tipe']); ?></td>
                            <td class="teks-tebal"><?php echo aman($row['nama_barang']); ?></td>
                            <td><?php echo aman($row['nama_kategori']); ?></td>
                            <td><?php echo aman($row['lokasi']); ?></td>
                            <td><?php echo badge_status($row['status']); ?></td>
                            <td class="teks-kanan">
                                <a href="detail_laporan.php?id=<?php echo (int) $row['id_laporan']; ?>" class="btn btn-sekunder btn-kecil">
                                    Detail
                                </a>
                            </td>
                        </tr>
                    <?php endwhile; ?>
                <?php endif; ?>
            </tbody>
        </table>
    </div>
</section>

<?php require_once 'includes/footer.php'; ?>
