<?php
require_once 'koneksi.php';
cek_login();

$is_admin = ($_SESSION['role'] === 'admin');
$nim_user = isset($_SESSION['nim']) ? $_SESSION['nim'] : '';

if (isset($_GET['aksi']) && $_GET['aksi'] === 'hapus' && isset($_GET['id'])) {
    $id_hapus = (int) $_GET['id'];

    if ($id_hapus <= 0) {
        $_SESSION['gagal'] = "ID laporan tidak valid.";
    } else {
        $sql_cek = "SELECT laporan_barang.id_laporan, laporan_barang.nama_barang,
                           laporan_barang.foto, pelapor.nim AS nim_pelapor
                    FROM laporan_barang
                    JOIN pelapor ON laporan_barang.id_pelapor = pelapor.id_pelapor
                    WHERE laporan_barang.id_laporan = ?
                    LIMIT 1";
        $stmt_cek = mysqli_prepare($koneksi, $sql_cek);
        mysqli_stmt_bind_param($stmt_cek, "i", $id_hapus);
        mysqli_stmt_execute($stmt_cek);
        $data_lap = mysqli_fetch_assoc(mysqli_stmt_get_result($stmt_cek));
        mysqli_stmt_close($stmt_cek);

        if (!$data_lap) {
            $_SESSION['gagal'] = "Data laporan tidak ditemukan.";
        } elseif (!$is_admin && ($nim_user === '' || $data_lap['nim_pelapor'] !== $nim_user)) {
            $_SESSION['gagal'] = "Akses ditolak! Anda hanya dapat menghapus laporan milik Anda sendiri.";
        } else {
            $stmt_hapus = mysqli_prepare($koneksi, "DELETE FROM laporan_barang WHERE id_laporan = ?");
            mysqli_stmt_bind_param($stmt_hapus, "i", $id_hapus);
            $hapus = mysqli_stmt_execute($stmt_hapus);
            mysqli_stmt_close($stmt_hapus);

            if ($hapus) {
                hapus_file_upload($data_lap['foto'] ?? '');
                catat_notifikasi($koneksi, $_SESSION['id_user'], 'hapus', "Anda menghapus laporan: " . $data_lap['nama_barang'], "laporan.php");
                if ($is_admin) {
                    $id_pemilik = cari_id_user_by_nim($koneksi, $data_lap['nim_pelapor']);
                    if ($id_pemilik > 0 && $id_pemilik !== (int) $_SESSION['id_user']) {
                        catat_notifikasi($koneksi, $id_pemilik, 'hapus', "Laporan '" . $data_lap['nama_barang'] . "' dihapus oleh Admin.", "laporan.php?milik=saya");
                    }
                }
                $_SESSION['sukses'] = "Laporan '" . $data_lap['nama_barang'] . "' berhasil dihapus.";
            } else {
                $_SESSION['gagal'] = "Gagal menghapus laporan.";
            }
        }
    }

    header("Location: laporan.php");
    exit;
}

$q           = isset($_GET['q']) ? trim($_GET['q']) : '';
$milik       = (isset($_GET['milik']) && $_GET['milik'] === 'saya') ? 'saya' : '';
$id_kategori = isset($_GET['id_kategori']) ? (int) $_GET['id_kategori'] : 0;
$lokasi      = isset($_GET['lokasi']) ? trim($_GET['lokasi']) : '';
$tipe        = isset($_GET['tipe']) ? trim($_GET['tipe']) : '';
$status      = isset($_GET['status']) ? trim($_GET['status']) : '';
$verifikasi  = isset($_GET['verifikasi']) ? trim($_GET['verifikasi']) : '';

$daftar_status     = ['Aktif', 'Cocok/Ditemukan', 'Dikembalikan', 'Ditutup'];
$daftar_verifikasi = ['Menunggu', 'Valid', 'Tidak Valid'];
if ($tipe !== 'Hilang' && $tipe !== 'Ditemukan') {
    $tipe = '';
}
if (!in_array($status, $daftar_status, true)) {
    $status = '';
}
if (!in_array($verifikasi, $daftar_verifikasi, true)) {
    $verifikasi = '';
}
if ($id_kategori < 0) {
    $id_kategori = 0;
}

$filter_nim       = ($milik === 'saya' && $nim_user !== '') ? $nim_user : '';
$admin_flag       = $is_admin ? 1 : 0;
$milik_flag       = ($milik === 'saya' && $nim_user !== '') ? 1 : 0;
$filter_verif     = ($is_admin || $milik === 'saya') ? $verifikasi : '';
$ada_lanjutan     = ($id_kategori > 0 || $lokasi !== '' || $tipe !== '' || $status !== '' || $filter_verif !== '');
$ada_filter_aktif = ($q !== '' || $milik === 'saya' || $ada_lanjutan);

$notif_pelapor = (!$is_admin && $milik === 'saya') ? ambil_notif_verifikasi($koneksi, (int) $_SESSION['id_user']) : [];

$res_kategori = mysqli_query($koneksi, "SELECT * FROM kategori_barang ORDER BY nama_kategori ASC");
$res_lokasi   = mysqli_query($koneksi, "SELECT DISTINCT lokasi FROM laporan_barang ORDER BY lokasi ASC");

$pola = '%' . $q . '%';
$sql  = "SELECT laporan_barang.*, kategori_barang.nama_kategori,
                pelapor.nama AS nama_pelapor, pelapor.nim AS nim_pelapor
         FROM laporan_barang
         JOIN kategori_barang ON laporan_barang.id_kategori = kategori_barang.id_kategori
         JOIN pelapor ON laporan_barang.id_pelapor = pelapor.id_pelapor
         WHERE (? = '' OR laporan_barang.nama_barang LIKE ? OR laporan_barang.lokasi LIKE ? OR laporan_barang.ciri LIKE ? OR laporan_barang.tipe LIKE ? OR laporan_barang.status LIKE ? OR kategori_barang.nama_kategori LIKE ? OR pelapor.nama LIKE ?)
           AND (? = '' OR pelapor.nim = ?)
           AND (? = 0  OR laporan_barang.id_kategori = ?)
           AND (? = '' OR laporan_barang.lokasi = ?)
           AND (? = '' OR laporan_barang.tipe = ?)
           AND (? = '' OR laporan_barang.status = ?)
           AND (? = 1  OR ? = 1 OR laporan_barang.status_verifikasi = 'Valid')
           AND (? = '' OR laporan_barang.status_verifikasi = ?)
         ORDER BY laporan_barang.tanggal DESC, laporan_barang.id_laporan DESC";

$stmt_cari = mysqli_prepare($koneksi, $sql);
mysqli_stmt_bind_param(
    $stmt_cari,
    "ssssssssssiissssssiiss",
    $q,
    $pola,
    $pola,
    $pola,
    $pola,
    $pola,
    $pola,
    $pola,
    $filter_nim,
    $filter_nim,
    $id_kategori,
    $id_kategori,
    $lokasi,
    $lokasi,
    $tipe,
    $tipe,
    $status,
    $status,
    $admin_flag,
    $milik_flag,
    $filter_verif,
    $filter_verif
);
mysqli_stmt_execute($stmt_cari);
$result = mysqli_stmt_get_result($stmt_cari);

$daftar_laporan = [];
while ($baris = mysqli_fetch_assoc($result)) {
    $daftar_laporan[] = $baris;
}
mysqli_stmt_close($stmt_cari);
$jumlah_data = count($daftar_laporan);

$query_ekspor = http_build_query(array_filter([
    'q'           => $q,
    'id_kategori' => $id_kategori > 0 ? $id_kategori : '',
    'lokasi'      => $lokasi,
    'tipe'        => $tipe,
    'status'      => $status,
], function ($v) {
    return $v !== '';
}));
$suffix_ekspor = $query_ekspor !== '' ? '?' . $query_ekspor : '';

$judul_halaman = ($milik === 'saya') ? "Laporan Saya" : "Katalog Laporan";
require_once 'includes/header.php';
?>

<section class="<?php echo $kelas_banner; ?>">
    <div>
        <h2><?php echo ($milik === 'saya') ? 'Laporan Saya (NIM ' . aman($nim_user) . ')' : 'Katalog Barang Hilang &amp; Temuan'; ?></h2>
        <p class="subjudul">
            <?php echo ($milik === 'saya')
                ? 'Kelola daftar laporan barang yang pernah Anda ajukan.'
                : 'Telusuri katalog barang kampus atau saring berdasarkan kategori, lokasi, tipe, dan status.'; ?>
        </p>
    </div>
    <a href="tambah_laporan.php" class="btn btn-amber">+ Tambah Laporan</a>
</section>

<?php if (count($notif_pelapor) > 0): ?>
    <section class="kartu panel-notif-verifikasi">
        <div class="kartu-header">
            <div>
                <h3 class="kartu-judul">Status Konfirmasi &amp; Pembaruan dari Admin</h3>
                <span class="teks-kecil teks-redup">Laporan akan tampil di Beranda jika sudah dinyatakan Valid oleh Admin</span>
            </div>
            <a href="baca_notifikasi.php?semua=1" class="btn btn-utama btn-kecil btn-pil">Tandai Sudah Dibaca</a>
        </div>
        <div class="kartu-body daftar-notif-beranda">
            <?php foreach ($notif_pelapor as $np): ?>
                <?php
                $kelas_baris = 'info';
                $label_notif = 'Diperbarui Admin';
                if ($np['jenis'] === 'valid') {
                    $kelas_baris = 'valid';
                    $label_notif = 'Laporan Valid';
                } elseif ($np['jenis'] === 'tidak_valid') {
                    $kelas_baris = 'tidak-valid';
                    $label_notif = 'Tidak Valid';
                }
                ?>
                <div class="item-notif-verifikasi <?php echo $kelas_baris; ?>">
                    <div class="item-notif-teks">
                        <div class="grup-tombol mb-1">
                            <span class="badge <?php echo $kelas_baris === 'valid' ? 'badge-valid' : ($kelas_baris === 'tidak-valid' ? 'badge-tidak-valid' : 'badge-aktif'); ?>">
                                <?php echo $label_notif; ?>
                            </span>
                            <span class="teks-kecil teks-redup"><?php echo aman(waktu_relatif($np['waktu'])); ?></span>
                        </div>
                        <div class="teks-tebal" style="font-size: 0.9rem;"><?php echo aman($np['pesan']); ?></div>
                    </div>
                    <a href="baca_notifikasi.php?id=<?php echo (int) $np['id_notifikasi']; ?>" class="btn btn-sekunder btn-kecil btn-pil">Lihat Detail &rarr;</a>
                </div>
            <?php endforeach; ?>
        </div>
    </section>
<?php endif; ?>

<section class="kartu kartu-overflow-visible">
    <div class="kartu-body">
        <form method="GET" action="laporan.php">
            <?php if ($milik === 'saya'): ?>
                <input type="hidden" name="milik" value="saya">
            <?php endif; ?>
            <?php if ($filter_verif !== ''): ?>
                <input type="hidden" name="verifikasi" value="<?php echo aman($filter_verif); ?>">
            <?php endif; ?>

            <div class="omni-cari-wrap">
                <div class="omni-cari-pil">
                    <span class="omni-ikon">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                            <circle cx="11" cy="11" r="8"></circle>
                            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                        </svg>
                    </span>
                    <input
                        type="text"
                        name="q"
                        class="omni-input"
                        placeholder="Cari nama barang, lokasi, ciri, kategori, tipe, atau pelapor..."
                        value="<?php echo aman($q); ?>"
                        autocomplete="off"
                    >
                    <button type="button" class="omni-clear" title="Bersihkan pencarian">&times;</button>
                    <button type="submit" class="btn btn-utama omni-submit">Cari</button>
                </div>
                <div class="omni-dropdown"></div>
            </div>

            <div class="baris-kontrol-filter">
                <div class="baris-chip-cepat mt-0">
                    <span class="chip-label">Filter Cepat:</span>
                    <a href="laporan.php<?php echo $milik === 'saya' ? '?milik=saya' : ''; ?>" class="chip-cepat <?php echo (!$ada_lanjutan && $q === '') ? 'aktif' : ''; ?>">Semua</a>
                    <a href="laporan.php?tipe=Hilang<?php echo $milik === 'saya' ? '&milik=saya' : ''; ?>" class="chip-cepat <?php echo $tipe === 'Hilang' ? 'aktif' : ''; ?>">Hilang</a>
                    <a href="laporan.php?tipe=Ditemukan<?php echo $milik === 'saya' ? '&milik=saya' : ''; ?>" class="chip-cepat <?php echo $tipe === 'Ditemukan' ? 'aktif' : ''; ?>">Ditemukan</a>
                    <a href="laporan.php?status=Aktif<?php echo $milik === 'saya' ? '&milik=saya' : ''; ?>" class="chip-cepat <?php echo $status === 'Aktif' ? 'aktif' : ''; ?>">Aktif</a>
                    <a href="laporan.php?status=Dikembalikan<?php echo $milik === 'saya' ? '&milik=saya' : ''; ?>" class="chip-cepat <?php echo $status === 'Dikembalikan' ? 'aktif' : ''; ?>">Dikembalikan</a>
                    <?php if ($is_admin || $milik === 'saya'): ?>
                        <a href="laporan.php?verifikasi=Menunggu<?php echo $milik === 'saya' ? '&milik=saya' : ''; ?>" class="chip-cepat <?php echo $verifikasi === 'Menunggu' ? 'aktif' : ''; ?>">Menunggu Verifikasi</a>
                        <a href="laporan.php?verifikasi=Tidak%20Valid<?php echo $milik === 'saya' ? '&milik=saya' : ''; ?>" class="chip-cepat <?php echo $verifikasi === 'Tidak Valid' ? 'aktif' : ''; ?>">Tidak Valid</a>
                    <?php endif; ?>
                </div>

                <div class="grup-tombol">
                    <button type="button" class="btn btn-sekunder btn-filter-lanjutan" onclick="toggleFilterLanjutan()">
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"></polygon>
                        </svg>
                        Filter Lanjutan
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                            <polyline points="6 9 12 15 18 9"></polyline>
                        </svg>
                    </button>
                    <?php if ($ada_filter_aktif): ?>
                        <a href="laporan.php" class="btn btn-bahaya btn-kecil btn-pil">Reset Semua</a>
                    <?php endif; ?>
                </div>
            </div>

            <div id="panelFilterLanjutan" class="panel-filter-lanjutan <?php echo $ada_lanjutan ? 'terbuka' : ''; ?>">
                <div class="baris-filter-4">
                    <div>
                        <label for="id_kategori" class="form-label">Kategori</label>
                        <select id="id_kategori" name="id_kategori" class="form-select">
                            <option value="0">Semua Kategori</option>
                            <?php while ($kat = mysqli_fetch_assoc($res_kategori)): ?>
                                <option value="<?php echo (int) $kat['id_kategori']; ?>" <?php echo $id_kategori === (int) $kat['id_kategori'] ? 'selected' : ''; ?>>
                                    <?php echo aman($kat['nama_kategori']); ?>
                                </option>
                            <?php endwhile; ?>
                        </select>
                    </div>

                    <div>
                        <label for="lokasi" class="form-label">Lokasi</label>
                        <select id="lokasi" name="lokasi" class="form-select">
                            <option value="">Semua Lokasi</option>
                            <?php while ($lok = mysqli_fetch_assoc($res_lokasi)): ?>
                                <option value="<?php echo aman($lok['lokasi']); ?>" <?php echo $lokasi === $lok['lokasi'] ? 'selected' : ''; ?>>
                                    <?php echo aman($lok['lokasi']); ?>
                                </option>
                            <?php endwhile; ?>
                        </select>
                    </div>

                    <div>
                        <label for="tipe" class="form-label">Tipe</label>
                        <select id="tipe" name="tipe" class="form-select">
                            <option value="">Semua Tipe</option>
                            <option value="Hilang" <?php echo $tipe === 'Hilang' ? 'selected' : ''; ?>>Hilang</option>
                            <option value="Ditemukan" <?php echo $tipe === 'Ditemukan' ? 'selected' : ''; ?>>Ditemukan</option>
                        </select>
                    </div>

                    <div>
                        <label for="status" class="form-label">Status</label>
                        <select id="status" name="status" class="form-select">
                            <option value="">Semua Status</option>
                            <?php foreach ($daftar_status as $st): ?>
                                <option value="<?php echo aman($st); ?>" <?php echo $status === $st ? 'selected' : ''; ?>>
                                    <?php echo aman($st); ?>
                                </option>
                            <?php endforeach; ?>
                        </select>
                    </div>
                </div>

                <div class="baris-aksi-filter">
                    <button type="submit" class="btn btn-gelap btn-kecil btn-pil">Terapkan Filter</button>
                    <?php if ($ada_filter_aktif): ?>
                        <a href="laporan.php<?php echo $milik === 'saya' ? '?milik=saya' : ''; ?>" class="btn btn-sekunder btn-kecil btn-pil">Reset</a>
                    <?php endif; ?>
                </div>
            </div>
        </form>
    </div>
</section>

<section class="kartu mb-0">
    <div class="kartu-header">
        <div>
            <span class="teks-kecil teks-redup">
                Menampilkan <strong class="teks-tebal"><?php echo (int) $jumlah_data; ?></strong> barang di katalog
            </span>
            <?php if (!$is_admin): ?>
                <div class="teks-kecil teks-redup">Mahasiswa hanya dapat mengubah atau menghapus laporan miliknya sendiri.</div>
            <?php endif; ?>
        </div>

        <div class="baris-kontrol-filter">
            <?php if ($is_admin): ?>
                <div class="grup-tombol">
                    <a href="export_excel.php<?php echo aman($suffix_ekspor); ?>" class="btn btn-hijau btn-kecil btn-pil">Export Excel</a>
                    <a href="export_pdf.php<?php echo aman($suffix_ekspor); ?>" target="_blank" rel="noopener" class="btn btn-merah-solid btn-kecil btn-pil">Export PDF</a>
                </div>
            <?php endif; ?>

            <div class="saklar-tampilan">
                <button type="button" id="btnModeKartu" class="tombol-saklar aktif" onclick="ubahTampilanLaporan('kartu')">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <rect x="3" y="3" width="7" height="7"></rect>
                        <rect x="14" y="3" width="7" height="7"></rect>
                        <rect x="14" y="14" width="7" height="7"></rect>
                        <rect x="3" y="14" width="7" height="7"></rect>
                    </svg>
                    Katalog Kartu
                </button>
                <button type="button" id="btnModeTabel" class="tombol-saklar" onclick="ubahTampilanLaporan('tabel')">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <line x1="8" y1="6" x2="21" y2="6"></line>
                        <line x1="8" y1="12" x2="21" y2="12"></line>
                        <line x1="8" y1="18" x2="21" y2="18"></line>
                        <line x1="3" y1="6" x2="3.01" y2="6"></line>
                        <line x1="3" y1="12" x2="3.01" y2="12"></line>
                        <line x1="3" y1="18" x2="3.01" y2="18"></line>
                    </svg>
                    Tampilan Tabel
                </button>
            </div>
        </div>
    </div>

    <?php if ($jumlah_data === 0): ?>
        <div class="kotak-kosong">
            <div class="ikon-kosong">
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <circle cx="11" cy="11" r="8"></circle>
                    <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                </svg>
            </div>
            <h3>Data tidak ditemukan</h3>
            <p class="teks-redup teks-kecil mb-3">
                Tidak ada barang yang cocok dengan kata kunci atau filter yang Anda pilih.
            </p>
            <a href="laporan.php" class="btn btn-sekunder btn-kecil btn-pil">Reset Filter</a>
        </div>
    <?php else: ?>
        <div id="tampilanKartu" class="wadah-katalog">
            <div class="grid-katalog">
                <?php foreach ($daftar_laporan as $baris): ?>
                    <?php
                    $info_kat     = katalog_kategori_info($baris['nama_kategori']);
                    $jalur_foto   = tampilkan_foto_barang($baris['foto'] ?? '');
                    $boleh_kelola = $is_admin || ($nim_user !== '' && $baris['nim_pelapor'] === $nim_user);
                    ?>
                    <article class="kartu-produk">
                        <div class="produk-thumb <?php echo !empty($jalur_foto) ? 'punya-foto' : $info_kat['kelas']; ?>">
                            <div class="produk-badge-kiri"><?php echo badge_tipe($baris['tipe']); ?></div>
                            <div class="produk-badge-kanan"><?php echo badge_status($baris['status']); ?></div>
                            <?php if (!empty($jalur_foto)): ?>
                                <img src="<?php echo aman($jalur_foto); ?>" alt="<?php echo aman($baris['nama_barang']); ?>" class="produk-foto" loading="lazy">
                            <?php else: ?>
                                <div class="produk-ikon"><?php echo $info_kat['svg']; ?></div>
                            <?php endif; ?>
                        </div>

                        <div class="produk-body">
                            <div class="produk-kategori"><?php echo aman($baris['nama_kategori']); ?></div>
                            <h4 class="produk-judul"><?php echo aman($baris['nama_barang']); ?></h4>
                            <?php if ($is_admin || $milik === 'saya'): ?>
                                <div class="mb-1"><?php echo badge_verifikasi($baris['status_verifikasi'] ?? 'Valid'); ?></div>
                            <?php endif; ?>
                            <p class="produk-deskripsi"><?php echo aman($baris['ciri']); ?></p>
                            <?php if (($is_admin || $milik === 'saya') && !empty($baris['catatan_admin'])): ?>
                                <div class="teks-kecil teks-redup mb-2"><strong>Catatan Admin:</strong> <?php echo aman($baris['catatan_admin']); ?></div>
                            <?php endif; ?>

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
                                <?php if ($boleh_kelola): ?>
                                    <a href="edit_laporan.php?id=<?php echo (int) $baris['id_laporan']; ?>" class="btn-ikon btn-edit" title="Edit Laporan">
                                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                            <path d="M12 20h9"></path>
                                            <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path>
                                        </svg>
                                    </a>
                                    <a
                                        href="laporan.php?aksi=hapus&id=<?php echo (int) $baris['id_laporan']; ?>"
                                        class="btn-ikon btn-bahaya"
                                        title="Hapus Laporan"
                                        onclick="return konfirmasiHapus(this, 'Yakin ingin menghapus data ini?')"
                                    >
                                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                            <polyline points="3 6 5 6 21 6"></polyline>
                                            <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>
                                        </svg>
                                    </a>
                                <?php endif; ?>
                                <a href="detail_laporan.php?id=<?php echo (int) $baris['id_laporan']; ?>" class="btn btn-utama btn-kecil btn-pil">Lihat Detail</a>
                            </div>
                        </div>
                    </article>
                <?php endforeach; ?>
            </div>
        </div>

        <div id="tampilanTabel" class="tabel-responsif" style="display: none;">
            <table class="tabel-data">
                <thead>
                    <tr>
                        <th>No</th>
                        <th>Tanggal</th>
                        <th>Tipe</th>
                        <th>Nama Barang</th>
                        <th>Kategori</th>
                        <th>Lokasi</th>
                        <th>Pelapor</th>
                        <?php if ($is_admin || $milik === 'saya'): ?>
                            <th>Verifikasi</th>
                        <?php endif; ?>
                        <th>Status</th>
                        <th class="teks-kanan">Aksi</th>
                    </tr>
                </thead>
                <tbody>
                    <?php
                    $no = 1;
                    foreach ($daftar_laporan as $baris):
                        $info_kat     = katalog_kategori_info($baris['nama_kategori']);
                        $jalur_foto   = tampilkan_foto_barang($baris['foto'] ?? '');
                        $boleh_kelola = $is_admin || ($nim_user !== '' && $baris['nim_pelapor'] === $nim_user);
                    ?>
                        <tr>
                            <td class="teks-redup"><?php echo $no++; ?></td>
                            <td class="tanpa-putus teks-kecil teks-redup"><?php echo aman(format_tanggal_indo($baris['tanggal'])); ?></td>
                            <td><?php echo badge_tipe($baris['tipe']); ?></td>
                            <td>
                                <div class="tabel-item-wrap">
                                    <?php if (!empty($jalur_foto)): ?>
                                        <img src="<?php echo aman($jalur_foto); ?>" alt="<?php echo aman($baris['nama_barang']); ?>" class="tabel-thumb" loading="lazy">
                                    <?php else: ?>
                                        <span class="tabel-thumb-ikon <?php echo $info_kat['kelas']; ?>"><?php echo $info_kat['svg']; ?></span>
                                    <?php endif; ?>
                                    <span class="teks-tebal"><?php echo aman($baris['nama_barang']); ?></span>
                                </div>
                            </td>
                            <td><?php echo aman($baris['nama_kategori']); ?></td>
                            <td><?php echo aman($baris['lokasi']); ?></td>
                            <td class="teks-kecil">
                                <div class="teks-tebal"><?php echo aman($baris['nama_pelapor']); ?></div>
                                <div class="teks-redup"><?php echo aman($baris['nim_pelapor']); ?></div>
                            </td>
                            <?php if ($is_admin || $milik === 'saya'): ?>
                                <td><?php echo badge_verifikasi($baris['status_verifikasi'] ?? 'Valid'); ?></td>
                            <?php endif; ?>
                            <td><?php echo badge_status($baris['status']); ?></td>
                            <td class="teks-kanan tanpa-putus">
                                <a href="detail_laporan.php?id=<?php echo (int) $baris['id_laporan']; ?>" class="btn btn-sekunder btn-kecil btn-pil">Detail</a>

                                <?php if ($boleh_kelola): ?>
                                    <a href="edit_laporan.php?id=<?php echo (int) $baris['id_laporan']; ?>" class="btn btn-edit btn-kecil btn-pil">Edit</a>
                                    <a
                                        href="laporan.php?aksi=hapus&id=<?php echo (int) $baris['id_laporan']; ?>"
                                        class="btn btn-bahaya btn-kecil btn-pil"
                                        onclick="return konfirmasiHapus(this, 'Yakin ingin menghapus data ini?')"
                                    >Hapus</a>
                                <?php endif; ?>
                            </td>
                        </tr>
                    <?php endforeach; ?>
                </tbody>
            </table>
        </div>
    <?php endif; ?>
</section>

<?php require_once 'includes/footer.php'; ?>