<?php
require_once 'koneksi.php';
cek_login();

$id_user       = (int) $_SESSION['id_user'];
$is_admin      = ($_SESSION['role'] === 'admin');
$filter_status = (isset($_GET['filter']) && $_GET['filter'] === 'belum_dibaca') ? 'belum_dibaca' : 'semua';

$stmt_notif = mysqli_prepare(
    $koneksi,
    "SELECT id_notifikasi, jenis, judul, pesan, tautan, sudah_dibaca, waktu
     FROM notifikasi
     WHERE id_user = ? AND (? = 'semua' OR sudah_dibaca = 0)
     ORDER BY waktu DESC, id_notifikasi DESC
     LIMIT 100"
);
mysqli_stmt_bind_param($stmt_notif, "is", $id_user, $filter_status);
mysqli_stmt_execute($stmt_notif);
$res_notif = mysqli_stmt_get_result($stmt_notif);

$daftar_semua = [];
while ($row = mysqli_fetch_assoc($res_notif)) {
    $daftar_semua[] = $row;
}
mysqli_stmt_close($stmt_notif);

$stmt_hit = mysqli_prepare(
    $koneksi,
    "SELECT COUNT(*) AS semua,
            SUM(CASE WHEN sudah_dibaca = 0 THEN 1 ELSE 0 END) AS belum
     FROM notifikasi
     WHERE id_user = ?"
);
mysqli_stmt_bind_param($stmt_hit, "i", $id_user);
mysqli_stmt_execute($stmt_hit);
$row_hit    = mysqli_fetch_assoc(mysqli_stmt_get_result($stmt_hit));
$jml_semua  = (int) ($row_hit['semua'] ?? 0);
$jml_belum  = (int) ($row_hit['belum'] ?? 0);
mysqli_stmt_close($stmt_hit);

$judul_halaman = "Semua Notifikasi";
require_once 'includes/header.php';
?>

<section class="<?php echo $kelas_banner; ?>">
    <div>
        <h2>Daftar Notifikasi</h2>
        <p class="subjudul">
            Riwayat pemberitahuan verifikasi laporan, pembaruan status barang, dan aktivitas akun Anda.
        </p>
    </div>
    <div class="grup-tombol">
        <?php if ($jml_belum > 0): ?>
            <a href="baca_notifikasi.php?semua=1" class="btn btn-amber btn-kecil btn-pil">Tandai Semua Dibaca</a>
        <?php endif; ?>
        <a href="<?php echo $is_admin ? 'dashboard_admin.php' : 'index.php'; ?>" class="btn btn-banner-putih btn-kecil btn-pil">&larr; Kembali ke Dashboard</a>
    </div>
</section>

<section class="kartu mb-0">
    <div class="kartu-header">
        <div class="baris-chip-cepat mt-0">
            <a href="notifikasi.php" class="chip-cepat <?php echo $filter_status === 'semua' ? 'aktif' : ''; ?>">
                Semua (<?php echo $jml_semua; ?>)
            </a>
            <a href="notifikasi.php?filter=belum_dibaca" class="chip-cepat <?php echo $filter_status === 'belum_dibaca' ? 'aktif' : ''; ?>">
                Belum Dibaca (<?php echo $jml_belum; ?>)
            </a>
        </div>
        <span class="teks-kecil teks-redup">Menampilkan maksimal 100 notifikasi terbaru</span>
    </div>

    <?php if (count($daftar_semua) === 0): ?>
        <div class="kotak-kosong">
            <h3>Tidak ada notifikasi</h3>
            <p class="teks-redup teks-kecil mb-0">
                <?php echo $filter_status === 'belum_dibaca'
                    ? 'Seluruh notifikasi Anda sudah dibaca.'
                    : 'Belum ada riwayat notifikasi untuk akun Anda.'; ?>
            </p>
        </div>
    <?php else: ?>
        <div class="notif-halaman-daftar">
            <?php foreach ($daftar_semua as $item): ?>
                <?php
                $isi_notif    = pecah_isi_notifikasi($item);
                $belum_dibaca = ((int) $item['sudah_dibaca'] === 0);
                ?>
                <div class="notif-item <?php echo $belum_dibaca ? 'belum-dibaca' : ''; ?>">
                    <div class="notif-judul"><?php echo aman($isi_notif['judul']); ?></div>
                    <div class="notif-detail"><?php echo aman($isi_notif['detail']); ?></div>
                    <div class="notif-meta-baris">
                        <span class="notif-waktu">
                            <?php echo aman(waktu_relatif($item['waktu'])); ?>
                            <?php echo $belum_dibaca ? ' — Belum dibaca' : ' — Sudah dibaca'; ?>
                        </span>
                        <a href="baca_notifikasi.php?id=<?php echo (int) $item['id_notifikasi']; ?>" class="notif-link-detail">Lihat detail notifikasi</a>
                    </div>
                </div>
            <?php endforeach; ?>
        </div>
    <?php endif; ?>
</section>

<?php require_once 'includes/footer.php'; ?>
