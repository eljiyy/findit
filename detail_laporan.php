<?php
require_once 'koneksi.php';
cek_login();

$is_admin = ($_SESSION['role'] === 'admin');
$nim_user = isset($_SESSION['nim']) ? $_SESSION['nim'] : '';

if (isset($_GET['id'])) {
    $id_laporan = (int) $_GET['id'];
} elseif (isset($_POST['id_laporan'])) {
    $id_laporan = (int) $_POST['id_laporan'];
} else {
    $id_laporan = 0;
}

if ($id_laporan <= 0) {
    $_SESSION['gagal'] = "ID laporan tidak valid.";
    header("Location: laporan.php");
    exit;
}

$daftar_status     = ['Aktif', 'Cocok/Ditemukan', 'Dikembalikan', 'Ditutup'];
$daftar_verifikasi = ['Menunggu', 'Valid', 'Tidak Valid'];

if ($_SERVER['REQUEST_METHOD'] === 'POST' && (isset($_POST['verifikasi_admin']) || isset($_POST['ubah_status_cepat']))) {
    if (!$is_admin) {
        $_SESSION['gagal'] = "Hanya Admin yang dapat memverifikasi atau mengubah status laporan.";
    } else {
        $status_baru     = isset($_POST['status_baru']) ? trim($_POST['status_baru']) : '';
        $verifikasi_baru = isset($_POST['status_verifikasi']) ? trim($_POST['status_verifikasi']) : 'Valid';
        $catatan_admin   = isset($_POST['catatan_admin']) ? trim($_POST['catatan_admin']) : '';
        $id_target_mhs   = isset($_POST['id_user_notif']) ? (int) $_POST['id_user_notif'] : 0;

        if (!in_array($status_baru, $daftar_status, true) || !in_array($verifikasi_baru, $daftar_verifikasi, true)) {
            $_SESSION['gagal'] = "Pilihan status atau keputusan verifikasi tidak valid.";
        } else {
            $stmt_nama = mysqli_prepare($koneksi, "SELECT nama_barang, status, status_verifikasi FROM laporan_barang WHERE id_laporan = ? LIMIT 1");
            mysqli_stmt_bind_param($stmt_nama, "i", $id_laporan);
            mysqli_stmt_execute($stmt_nama);
            $row_nama = mysqli_fetch_assoc(mysqli_stmt_get_result($stmt_nama));
            mysqli_stmt_close($stmt_nama);

            $catatan_db = ($catatan_admin !== '') ? $catatan_admin : null;
            $stmt_upd   = mysqli_prepare($koneksi, "UPDATE laporan_barang SET status = ?, status_verifikasi = ?, catatan_admin = ? WHERE id_laporan = ?");
            mysqli_stmt_bind_param($stmt_upd, "sssi", $status_baru, $verifikasi_baru, $catatan_db, $id_laporan);
            $ubah = mysqli_stmt_execute($stmt_upd);
            mysqli_stmt_close($stmt_upd);

            if ($ubah) {
                $judul_item      = $row_nama ? $row_nama['nama_barang'] : ('#' . $id_laporan);
                $verifikasi_lama = $row_nama ? ($row_nama['status_verifikasi'] ?? 'Valid') : 'Menunggu';
                catat_notifikasi($koneksi, $_SESSION['id_user'], 'status', "Anda memverifikasi/mengubah $judul_item ($verifikasi_baru | $status_baru)", "detail_laporan.php?id=" . $id_laporan);

                $nama_tujuan = kirim_notif_hasil_admin($koneksi, $id_laporan, $judul_item, $verifikasi_baru, $verifikasi_lama, $status_baru, $catatan_admin, $id_target_mhs, false);
                $info_mhs    = $nama_tujuan !== '' ? " dan notifikasi terkirim ke {$nama_tujuan}" : "";
                $_SESSION['sukses'] = "Verifikasi ({$verifikasi_baru}) dan status ({$status_baru}) berhasil disimpan{$info_mhs}.";
            } else {
                $_SESSION['gagal'] = "Gagal memperbarui verifikasi dan status laporan.";
            }
        }
    }

    header("Location: detail_laporan.php?id=" . $id_laporan);
    exit;
}

$sql_detail = "SELECT laporan_barang.*, kategori_barang.nama_kategori,
                      pelapor.nama AS nama_pelapor, pelapor.nim AS nim_pelapor, pelapor.kontak AS kontak_pelapor
               FROM laporan_barang
               JOIN kategori_barang ON laporan_barang.id_kategori = kategori_barang.id_kategori
               JOIN pelapor ON laporan_barang.id_pelapor = pelapor.id_pelapor
               WHERE laporan_barang.id_laporan = ?
               LIMIT 1";
$stmt_detail = mysqli_prepare($koneksi, $sql_detail);
mysqli_stmt_bind_param($stmt_detail, "i", $id_laporan);
mysqli_stmt_execute($stmt_detail);
$data = mysqli_fetch_assoc(mysqli_stmt_get_result($stmt_detail));
mysqli_stmt_close($stmt_detail);

if (!$data) {
    $_SESSION['gagal'] = "Data laporan tidak ditemukan.";
    header("Location: laporan.php");
    exit;
}

$verifikasi_item = $data['status_verifikasi'] ?? 'Valid';
if (!$is_admin && $verifikasi_item !== 'Valid' && ($nim_user === '' || $data['nim_pelapor'] !== $nim_user)) {
    $_SESSION['gagal'] = "Laporan ini sedang menunggu verifikasi Admin atau tidak ditampilkan di katalog publik.";
    header("Location: laporan.php");
    exit;
}

// cari saran kecocokan aktif dengan tipe berlawanan pada kategori yang sama
$tipe_lawan  = ($data['tipe'] === 'Hilang') ? 'Ditemukan' : 'Hilang';
$id_kat_item = (int) $data['id_kategori'];

$sql_cocok = "SELECT laporan_barang.id_laporan, laporan_barang.nama_barang, laporan_barang.tipe,
                     laporan_barang.tanggal, laporan_barang.lokasi, laporan_barang.ciri,
                     kategori_barang.nama_kategori
              FROM laporan_barang
              JOIN kategori_barang ON laporan_barang.id_kategori = kategori_barang.id_kategori
              WHERE laporan_barang.id_kategori = ?
                AND laporan_barang.tipe = ?
                AND laporan_barang.status = 'Aktif'
                AND laporan_barang.status_verifikasi = 'Valid'
                AND laporan_barang.id_laporan <> ?
              ORDER BY laporan_barang.tanggal DESC, laporan_barang.id_laporan DESC
              LIMIT 3";
$stmt_cocok = mysqli_prepare($koneksi, $sql_cocok);
mysqli_stmt_bind_param($stmt_cocok, "isi", $id_kat_item, $tipe_lawan, $id_laporan);
mysqli_stmt_execute($stmt_cocok);
$res_cocok = mysqli_stmt_get_result($stmt_cocok);

$daftar_cocok = [];
while ($c = mysqli_fetch_assoc($res_cocok)) {
    $daftar_cocok[] = $c;
}
mysqli_stmt_close($stmt_cocok);

$posisi_status = array_search($data['status'], $daftar_status, true);
if ($posisi_status === false) {
    $posisi_status = 0;
}

$teks_salin = "[FindIt Kampus Polibatam] Laporan #" . $data['id_laporan'] . "\n" .
              "Tipe: " . $data['tipe'] . " | Status: " . $data['status'] . "\n" .
              "Barang: " . $data['nama_barang'] . " (" . $data['nama_kategori'] . ")\n" .
              "Lokasi & Tanggal: " . $data['lokasi'] . ", " . format_tanggal_indo($data['tanggal']) . "\n" .
              "Ciri-ciri: " . $data['ciri'] . "\n" .
              "Pelapor: " . $data['nama_pelapor'] . " (" . $data['kontak_pelapor'] . ")";

$nomor_wa = format_nomor_wa($data['kontak_pelapor']);
$pesan_wa = "Halo " . $data['nama_pelapor'] . ", saya melihat laporan barang " . $data['tipe'] .
            " \"" . $data['nama_barang'] . "\" di FindIt Kampus Polibatam. Apakah barang ini masih dalam proses?";
$link_wa  = $nomor_wa !== '' ? "https://wa.me/" . $nomor_wa . "?text=" . urlencode($pesan_wa) : "";

$boleh_kelola     = $is_admin || ($nim_user !== '' && $data['nim_pelapor'] === $nim_user);
$jalur_foto       = tampilkan_foto_barang($data['foto'] ?? '');
$info_kat         = katalog_kategori_info($data['nama_kategori']);
$daftar_mahasiswa = $is_admin ? daftar_mahasiswa_notif($koneksi) : [];
$id_pelapor_user  = $is_admin ? cari_id_user_by_nim($koneksi, $data['nim_pelapor']) : 0;

$judul_halaman = "Detail Laporan #" . $data['id_laporan'];
require_once 'includes/header.php';
?>

<section class="<?php echo $kelas_banner; ?>">
    <div>
        <h2>Detail Laporan Barang #<?php echo (int) $data['id_laporan']; ?></h2>
        <p class="subjudul">Progres status kasus, rincian atribut barang, kontak WhatsApp, dan pencocokan pintar.</p>
    </div>
    <a href="laporan.php" class="btn btn-banner-putih btn-kecil btn-pil">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <line x1="19" y1="12" x2="5" y2="12"></line>
            <polyline points="12 19 5 12 12 5"></polyline>
        </svg>
        Kembali ke Katalog
    </a>
</section>

<div class="grid-detail">
    <section class="kartu mb-0">
        <div class="kartu-header">
            <h3 class="kartu-judul"><?php echo aman($data['nama_barang']); ?></h3>
            <div class="grup-tombol">
                <?php if ($boleh_kelola || $verifikasi_item !== 'Valid'): ?>
                    <?php echo badge_verifikasi($verifikasi_item); ?>
                <?php endif; ?>
                <?php echo badge_tipe($data['tipe']); ?>
                <?php echo badge_status($data['status']); ?>
            </div>
        </div>

        <div class="stepper-status">
            <?php foreach ($daftar_status as $idx => $nama_tahap): ?>
                <?php
                $kelas_tahap = "";
                if ($idx < $posisi_status) {
                    $kelas_tahap = "selesai";
                } elseif ($idx === $posisi_status) {
                    $kelas_tahap = "aktif";
                }
                ?>
                <div class="stepper-langkah <?php echo $kelas_tahap; ?>">
                    <span class="stepper-nomor">
                        <?php echo ($idx < $posisi_status) ? "&#10003;" : ($idx + 1); ?>
                    </span>
                    <span><?php echo aman($nama_tahap); ?></span>
                </div>
            <?php endforeach; ?>
        </div>

        <div class="kartu-body">
            <?php if ($verifikasi_item === 'Menunggu'): ?>
                <div class="kotak-verifikasi menunggu mb-3">
                    <strong>Menunggu Verifikasi Admin:</strong> Laporan ini belum tampil di Beranda/katalog umum sebelum dikonfirmasi oleh Admin.
                </div>
            <?php elseif ($verifikasi_item === 'Tidak Valid'): ?>
                <div class="kotak-verifikasi tidak-valid mb-3">
                    <strong>Laporan Tidak Valid:</strong> Admin menandai laporan ini tidak valid sehingga tidak ditampilkan di Beranda.
                    <?php if (!empty($data['catatan_admin'])): ?>
                        <div class="mt-1">Catatan Admin: <strong><?php echo aman($data['catatan_admin']); ?></strong></div>
                    <?php endif; ?>
                </div>
            <?php elseif (!empty($data['catatan_admin'])): ?>
                <div class="kotak-verifikasi valid mb-3">
                    <strong>Catatan Admin:</strong> <?php echo aman($data['catatan_admin']); ?>
                </div>
            <?php endif; ?>

            <div class="detail-foto-kotak <?php echo !empty($jalur_foto) ? 'punya-foto' : $info_kat['kelas']; ?>">
                <?php if (!empty($jalur_foto)): ?>
                    <img
                        src="<?php echo aman($jalur_foto); ?>"
                        alt="<?php echo aman($data['nama_barang']); ?>"
                        class="detail-foto-gambar"
                        onclick="bukaLightbox(this.src, this.alt)"
                        title="Klik untuk memperbesar foto"
                    >
                    <button type="button" class="detail-foto-zoom" onclick="bukaLightbox(this.previousElementSibling.src, this.previousElementSibling.alt)">
                        Perbesar Foto
                    </button>
                <?php else: ?>
                    <div class="produk-ikon"><?php echo $info_kat['svg']; ?></div>
                    <div class="teks-kecil teks-redup mt-2">Belum ada foto barang yang diunggah</div>
                <?php endif; ?>
            </div>

            <table class="tabel-data tabel-detail tabel-bergaris">
                <tbody>
                    <tr>
                        <th>ID Laporan</th>
                        <td><strong>#<?php echo (int) $data['id_laporan']; ?></strong></td>
                    </tr>
                    <tr>
                        <th>Tipe Laporan</th>
                        <td><?php echo badge_tipe($data['tipe']); ?></td>
                    </tr>
                    <tr>
                        <th>Kategori Barang</th>
                        <td><?php echo aman($data['nama_kategori']); ?></td>
                    </tr>
                    <tr>
                        <th>Tanggal Kejadian</th>
                        <td><?php echo aman(format_tanggal_indo($data['tanggal'])); ?></td>
                    </tr>
                    <tr>
                        <th>Lokasi di Kampus</th>
                        <td><?php echo aman($data['lokasi']); ?></td>
                    </tr>
                    <tr>
                        <th>Status Verifikasi</th>
                        <td><?php echo badge_verifikasi($verifikasi_item); ?></td>
                    </tr>
                    <tr>
                        <th>Status Penyelesaian</th>
                        <td><?php echo badge_status($data['status']); ?></td>
                    </tr>
                    <tr>
                        <th>Ciri-Ciri / Keterangan</th>
                        <td><?php echo nl2br(aman($data['ciri'])); ?></td>
                    </tr>
                </tbody>
            </table>

            <div class="grup-tombol mt-3">
                <button
                    type="button"
                    class="btn btn-sekunder"
                    data-info="<?php echo aman($teks_salin); ?>"
                    onclick="salinInfoLaporan(this)"
                >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                    </svg>
                    Salin Info Laporan
                </button>

                <?php if ($boleh_kelola): ?>
                    <a href="edit_laporan.php?id=<?php echo (int) $data['id_laporan']; ?>" class="btn btn-edit">Edit Laporan</a>
                    <a
                        href="laporan.php?aksi=hapus&id=<?php echo (int) $data['id_laporan']; ?>"
                        class="btn btn-bahaya"
                        onclick="return konfirmasiHapus(this, 'Yakin ingin menghapus data ini?')"
                    >Hapus Laporan</a>
                <?php endif; ?>
            </div>
        </div>
    </section>

    <div>
        <section class="kartu <?php echo $is_admin ? '' : 'mb-0'; ?>">
            <div class="kartu-header">
                <h3 class="kartu-judul">Informasi Pelapor</h3>
            </div>
            <div class="kartu-body">
                <div class="info-kontak-blok">
                    <div class="teks-redup teks-kecil mb-1">Nama Lengkap</div>
                    <div class="teks-tebal"><?php echo aman($data['nama_pelapor']); ?></div>
                </div>
                <div class="info-kontak-blok">
                    <div class="teks-redup teks-kecil mb-1">NIM / Identitas</div>
                    <div class="teks-tebal angka-tabular"><?php echo aman($data['nim_pelapor']); ?></div>
                </div>
                <div class="info-kontak-blok mb-3">
                    <div class="teks-redup teks-kecil mb-1">Kontak (HP / WhatsApp)</div>
                    <div class="teks-tebal angka-tabular"><?php echo aman($data['kontak_pelapor']); ?></div>
                </div>

                <?php if ($link_wa !== ''): ?>
                    <a href="<?php echo aman($link_wa); ?>" target="_blank" class="btn btn-hijau btn-penuh">
                        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path>
                        </svg>
                        Hubungi via WhatsApp
                    </a>
                <?php endif; ?>
            </div>
        </section>

        <?php if ($is_admin): ?>
            <section class="kartu mb-0">
                <div class="kartu-header">
                    <h3 class="kartu-judul">Verifikasi &amp; Status Admin</h3>
                </div>
                <div class="kartu-body">
                    <form method="POST" action="detail_laporan.php?id=<?php echo (int) $data['id_laporan']; ?>">
                        <input type="hidden" name="id_laporan" value="<?php echo (int) $data['id_laporan']; ?>">
                        <input type="hidden" name="verifikasi_admin" value="1">

                        <div class="form-grup">
                            <label for="status_verifikasi" class="form-label">Keputusan Verifikasi <span class="wajib">*</span></label>
                            <select id="status_verifikasi" name="status_verifikasi" class="form-select">
                                <option value="Valid" <?php echo $verifikasi_item === 'Valid' ? 'selected' : ''; ?>>Valid (Tampilkan di Beranda)</option>
                                <option value="Menunggu" <?php echo $verifikasi_item === 'Menunggu' ? 'selected' : ''; ?>>Menunggu Verifikasi</option>
                                <option value="Tidak Valid" <?php echo $verifikasi_item === 'Tidak Valid' ? 'selected' : ''; ?>>Tidak Valid (Tolak / Sembunyikan)</option>
                            </select>
                        </div>

                        <div class="form-grup">
                            <label for="status_baru" class="form-label">Status Penyelesaian <span class="wajib">*</span></label>
                            <select id="status_baru" name="status_baru" class="form-select">
                                <?php foreach ($daftar_status as $st): ?>
                                    <option value="<?php echo aman($st); ?>" <?php echo $data['status'] === $st ? 'selected' : ''; ?>>
                                        <?php echo aman($st); ?>
                                    </option>
                                <?php endforeach; ?>
                            </select>
                        </div>

                        <div class="form-grup">
                            <label for="id_user_notif" class="form-label">Kirim Notifikasi ke Mahasiswa</label>
                            <select id="id_user_notif" name="id_user_notif" class="form-select">
                                <option value="0">-- Tidak Kirim Notifikasi --</option>
                                <?php foreach ($daftar_mahasiswa as $mhs): ?>
                                    <option value="<?php echo (int) $mhs['id_user']; ?>" <?php echo $id_pelapor_user === (int) $mhs['id_user'] ? 'selected' : ''; ?>>
                                        <?php echo aman($mhs['nama'] . ' (' . $mhs['nim'] . ')'); ?>
                                    </option>
                                <?php endforeach; ?>
                            </select>
                            <div class="teks-kecil teks-redup mt-2">Notifikasi hasil verifikasi (Valid / Tidak Valid) atau pembaruan langsung muncul di Mahasiswa yang dipilih.</div>
                        </div>

                        <div class="form-grup">
                            <label for="catatan_admin" class="form-label">Catatan Admin (Opsional)</label>
                            <textarea id="catatan_admin" name="catatan_admin" rows="2" class="form-textarea" maxlength="255" placeholder="Contoh: Barang cocok atau foto kurang jelas..."><?php echo aman($data['catatan_admin'] ?? ''); ?></textarea>
                        </div>

                        <button type="submit" class="btn btn-utama btn-penuh">Simpan Verifikasi &amp; Kirim Notifikasi</button>
                    </form>
                </div>
            </section>
        <?php endif; ?>
    </div>
</div>

<section class="kartu mb-0">
    <div class="kartu-header">
        <div>
            <h3 class="kartu-judul">Kemungkinan Barang Cocok</h3>
            <span class="teks-kecil teks-redup">
                Menampilkan laporan <strong><?php echo aman($tipe_lawan); ?></strong> aktif pada kategori <strong><?php echo aman($data['nama_kategori']); ?></strong>
            </span>
        </div>
        <span class="badge badge-aktif"><?php echo count($daftar_cocok); ?> Saran</span>
    </div>
    <div class="kartu-body">
        <?php if (count($daftar_cocok) === 0): ?>
            <p class="teks-redup teks-kecil mb-0">
                Belum ada laporan <?php echo aman(strtolower($tipe_lawan)); ?> berstatus Aktif di kategori <?php echo aman($data['nama_kategori']); ?> saat ini.
            </p>
        <?php else: ?>
            <div class="grid-3">
                <?php foreach ($daftar_cocok as $cocok): ?>
                    <a href="detail_laporan.php?id=<?php echo (int) $cocok['id_laporan']; ?>" class="kartu-cocok">
                        <div>
                            <div class="kartu-item-atas mb-2">
                                <?php echo badge_tipe($cocok['tipe']); ?>
                                <span class="badge badge-aktif">Aktif</span>
                            </div>
                            <div class="produk-judul"><?php echo aman($cocok['nama_barang']); ?></div>
                            <div class="produk-meta">
                                <div class="produk-meta-baris">
                                    <span><?php echo aman($cocok['lokasi']); ?> &middot; <?php echo aman(format_tanggal_indo($cocok['tanggal'])); ?></span>
                                </div>
                            </div>
                            <p class="produk-deskripsi mb-0"><?php echo aman($cocok['ciri']); ?></p>
                        </div>
                        <div class="produk-footer" style="padding: 10px 0 0 0; border-top: 1px solid var(--garis);">
                            <span class="teks-kecil teks-tebal" style="color: var(--biru);">Lihat Detail &rarr;</span>
                        </div>
                    </a>
                <?php endforeach; ?>
            </div>
        <?php endif; ?>
    </div>
</section>

<?php require_once 'includes/footer.php'; ?>