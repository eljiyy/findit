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

$daftar_status     = ['Aktif', 'Cocok/Ditemukan', 'Dikembalikan', 'Ditutup'];
$daftar_verifikasi = ['Menunggu', 'Valid', 'Tidak Valid'];

if ($id_laporan > 0 && $_SERVER['REQUEST_METHOD'] === 'POST' && (isset($_POST['verifikasi_admin']) || isset($_POST['ubah_status_cepat']))) {
    if (!$is_admin) {
        $_SESSION['gagal'] = "Hanya Admin yang dapat memverifikasi atau mengubah status laporan.";
    } else {
        $status_baru     = isset($_POST['status_baru']) ? trim($_POST['status_baru']) : '';
        $verifikasi_baru = isset($_POST['status_verifikasi']) ? trim($_POST['status_verifikasi']) : 'Valid';
        $catatan_admin   = isset($_POST['catatan_admin']) ? trim($_POST['catatan_admin']) : '';
        $id_target_mhs   = isset($_POST['id_user_notif']) ? (int) $_POST['id_user_notif'] : 0;

        if (!in_array($status_baru, $daftar_status, true) || !in_array($verifikasi_baru, $daftar_verifikasi, true)) {
            $_SESSION['gagal'] = "Pilihan status atau keputusan verifikasi tidak valid.";
        } elseif ($verifikasi_baru === 'Tidak Valid' && $catatan_admin === '') {
            $_SESSION['gagal'] = "Catatan petugas wajib diisi jika laporan ditandai Tidak Valid.";
        } else {
            $stmt_nama = mysqli_prepare(
                $koneksi,
                "SELECT laporan_barang.nama_barang, laporan_barang.status, laporan_barang.status_verifikasi, pelapor.nim AS nim_pelapor
                 FROM laporan_barang
                 JOIN pelapor ON laporan_barang.id_pelapor = pelapor.id_pelapor
                 WHERE laporan_barang.id_laporan = ?
                 LIMIT 1"
            );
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
                $nama_petugas    = trim((string) ($_SESSION['nama'] ?? 'Admin'));

                catat_notifikasi(
                    $koneksi,
                    $_SESSION['id_user'],
                    'status',
                    "Anda ({$nama_petugas}) memverifikasi laporan '{$judul_item}' dengan keputusan '{$verifikasi_baru}' dan status penyelesaian '{$status_baru}'.",
                    "detail_laporan.php?id=" . $id_laporan,
                    "Verifikasi & Status Diperbarui — {$judul_item}"
                );

                $nama_tujuan    = kirim_notif_hasil_admin($koneksi, $id_laporan, $judul_item, $verifikasi_baru, $verifikasi_lama, $status_baru, $catatan_admin, $id_target_mhs, false);
                $id_pemilik_usr = cari_id_user_by_nim($koneksi, $row_nama['nim_pelapor'] ?? '');
                if ($id_pemilik_usr > 0 && $id_pemilik_usr !== $id_target_mhs && in_array($verifikasi_baru, ['Valid', 'Tidak Valid'], true)) {
                    $nama_pem = kirim_notif_hasil_admin($koneksi, $id_laporan, $judul_item, $verifikasi_baru, $verifikasi_lama, $status_baru, $catatan_admin, $id_pemilik_usr, false);
                    if ($nama_tujuan === '' && $nama_pem !== '') {
                        $nama_tujuan = $nama_pem;
                    }
                }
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

$data = null;
if ($id_laporan > 0) {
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
}

$verifikasi_item   = $data ? ($data['status_verifikasi'] ?? 'Valid') : '';
$laporan_ditemukan = ($data !== null) && ($is_admin || $verifikasi_item === 'Valid' || ($nim_user !== '' && $data['nim_pelapor'] === $nim_user));

$daftar_cocok = [];
if ($laporan_ditemukan) {
    $tipe_lawan  = ($data['tipe'] === 'Hilang') ? 'Ditemukan' : 'Hilang';
    $id_kat_item = (int) $data['id_kategori'];

    // cari kemungkinan kecocokan berdasarkan kategori yang sama atau kemiripan kata pada nama/lokasi
    $stopword   = ['yang', 'dan', 'atau', 'untuk', 'dari', 'kampus', 'polibatam', 'gedung', 'barang', 'hilang', 'ditemukan'];
    $kata_mentah = preg_split('/[^a-zA-Z0-9]+/', strtolower(trim((string) ($data['nama_barang'] . ' ' . $data['lokasi']))));
    $kata_kunci = [];
    foreach ($kata_mentah as $kata) {
        if (strlen($kata) >= 3 && !in_array($kata, $stopword, true) && !in_array($kata, $kata_kunci, true)) {
            $kata_kunci[] = $kata;
            if (count($kata_kunci) >= 4) {
                break;
            }
        }
    }

    $kondisi_kemiripan = ["laporan_barang.id_kategori = ?"];
    $tipe_param        = "sii";
    $param_nilai       = [$tipe_lawan, $id_laporan, $id_kat_item];

    foreach ($kata_kunci as $kw) {
        $pola_kw             = '%' . $kw . '%';
        $kondisi_kemiripan[] = "laporan_barang.nama_barang LIKE ?";
        $kondisi_kemiripan[] = "laporan_barang.lokasi LIKE ?";
        $tipe_param         .= "ss";
        $param_nilai[]       = $pola_kw;
        $param_nilai[]       = $pola_kw;
    }

    $tipe_param   .= "i";
    $param_nilai[] = $id_kat_item;

    $sql_cocok = "SELECT laporan_barang.id_laporan, laporan_barang.nama_barang, laporan_barang.tipe,
                         laporan_barang.tanggal, laporan_barang.lokasi, laporan_barang.ciri,
                         kategori_barang.nama_kategori
                  FROM laporan_barang
                  JOIN kategori_barang ON laporan_barang.id_kategori = kategori_barang.id_kategori
                  WHERE laporan_barang.tipe = ?
                    AND laporan_barang.status = 'Aktif'
                    AND laporan_barang.status_verifikasi = 'Valid'
                    AND laporan_barang.id_laporan <> ?
                    AND (" . implode(" OR ", $kondisi_kemiripan) . ")
                  ORDER BY (laporan_barang.id_kategori = ?) DESC, laporan_barang.tanggal DESC, laporan_barang.id_laporan DESC
                  LIMIT 3";
    $stmt_cocok = mysqli_prepare($koneksi, $sql_cocok);
    mysqli_stmt_bind_param($stmt_cocok, $tipe_param, ...$param_nilai);
    mysqli_stmt_execute($stmt_cocok);
    $res_cocok = mysqli_stmt_get_result($stmt_cocok);

    while ($c = mysqli_fetch_assoc($res_cocok)) {
        $daftar_cocok[] = $c;
    }
    mysqli_stmt_close($stmt_cocok);
}

$judul_halaman = $laporan_ditemukan ? ("Detail Laporan #" . $data['id_laporan']) : "Laporan Tidak Ditemukan";
require_once 'includes/header.php';
?>

<section class="<?php echo $kelas_banner; ?>">
    <div>
        <h2><?php echo $laporan_ditemukan ? ('Detail Laporan Barang #' . (int) $data['id_laporan']) : 'Detail Laporan Barang'; ?></h2>
        <p class="subjudul">
            <?php echo $laporan_ditemukan
                ? 'Progres status kasus, rincian atribut barang, kontak klaim pelapor maupun Admin, dan pencocokan pintar.'
                : 'Hasil pencarian rincian laporan barang kampus.'; ?>
        </p>
    </div>
    <a href="laporan.php" class="btn btn-banner-putih btn-kecil btn-pil">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <line x1="19" y1="12" x2="5" y2="12"></line>
            <polyline points="12 19 5 12 12 5"></polyline>
        </svg>
        Kembali ke Daftar Laporan
    </a>
</section>

<?php if (!$laporan_ditemukan): ?>
    <section class="kartu mb-0">
        <div class="kotak-kosong">
            <div class="ikon-kosong">
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <circle cx="11" cy="11" r="8"></circle>
                    <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                </svg>
            </div>
            <h3>Laporan tidak ditemukan</h3>
            <p class="teks-redup teks-kecil mb-3">
                Laporan yang Anda cari tidak ada di database, sudah dihapus, atau belum melewati verifikasi Admin.
            </p>
            <a href="laporan.php" class="btn btn-utama btn-pil">Kembali ke Daftar Laporan</a>
        </div>
    </section>
<?php else: ?>
    <?php
    $posisi_status = array_search($data['status'], $daftar_status, true);
    if ($posisi_status === false) {
        $posisi_status = 0;
    }

    $kontak_pelapor = trim((string) ($data['kontak_pelapor'] ?? ''));
    $is_email       = (bool) filter_var($kontak_pelapor, FILTER_VALIDATE_EMAIL);
    $nomor_wa_pel   = $is_email ? '' : format_nomor_wa($kontak_pelapor);
    $pesan_wa_pel   = "Halo {$data['nama_pelapor']}, saya melihat laporan #{$data['id_laporan']} ({$data['tipe']}) barang \"{$data['nama_barang']}\" di {$data['lokasi']} pada FindIt Polibatam. Saya ingin mengonfirmasi dan menindaklanjuti klaim barang tersebut.";
    $link_wa_pel    = $nomor_wa_pel !== '' ? "https://wa.me/" . $nomor_wa_pel . "?text=" . urlencode($pesan_wa_pel) : "";

    $nomor_admin_tampil = defined('NOMOR_WA_ADMIN_CADANGAN') ? NOMOR_WA_ADMIN_CADANGAN : '081572877012';
    $nomor_admin_wa     = format_nomor_wa($nomor_admin_tampil);
    $pesan_wa_admin     = "Halo Admin FindIt Polibatam, saya ingin mengklaim atau menindaklanjuti laporan #{$data['id_laporan']} ({$data['tipe']}) barang \"{$data['nama_barang']}\" di lokasi {$data['lokasi']}. Data pelapor: {$data['nama_pelapor']} ({$kontak_pelapor}). Namun pelapor saat ini sulit dihubungi, mohon bantuan verifikasi dan klaim barang melalui Admin.";
    $link_wa_admin      = "https://wa.me/" . $nomor_admin_wa . "?text=" . urlencode($pesan_wa_admin);

    $is_pemilik       = ($nim_user !== '' && $data['nim_pelapor'] === $nim_user);
    $boleh_edit       = $is_admin || ($is_pemilik && $verifikasi_item === 'Tidak Valid');
    $boleh_hapus      = $is_admin || $is_pemilik;
    $jalur_foto       = tampilkan_foto_barang($data['foto'] ?? '');
    $info_kat         = katalog_kategori_info($data['nama_kategori']);
    $daftar_mahasiswa = $is_admin ? daftar_mahasiswa_notif($koneksi) : [];
    $id_pelapor_user  = $is_admin ? cari_id_user_by_nim($koneksi, $data['nim_pelapor']) : 0;
    ?>

    <div class="grid-detail">
        <section class="kartu mb-0">
            <div class="kartu-header">
                <h3 class="kartu-judul"><?php echo aman($data['nama_barang']); ?></h3>
                <div class="grup-tombol">
                    <?php if ($is_admin || $is_pemilik || $verifikasi_item !== 'Valid'): ?>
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
                        <strong>Menunggu Verifikasi Petugas:</strong> Laporan ini berstatus Aktif dan masih menunggu konfirmasi petugas sebelum tampil di halaman Beranda.
                    </div>
                <?php elseif ($verifikasi_item === 'Tidak Valid'): ?>
                    <div class="kotak-verifikasi tidak-valid mb-3">
                        <strong>Laporan Ditandai Tidak Valid:</strong> Petugas menandai laporan ini perlu diperbaiki sehingga belum tampil di Beranda.
                        <?php if (!empty($data['catatan_admin'])): ?>
                            <div class="mt-1">Catatan Petugas: <strong><?php echo aman($data['catatan_admin']); ?></strong></div>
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
                            onerror="tanganiGambarRusak(this)"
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

                <?php if ($boleh_edit || $boleh_hapus): ?>
                    <div class="grup-tombol mt-3">
                        <?php if ($boleh_edit): ?>
                            <a href="edit_laporan.php?id=<?php echo (int) $data['id_laporan']; ?>" class="btn btn-edit"><?php echo $is_admin ? 'Edit Laporan' : 'Perbaiki Laporan'; ?></a>
                        <?php endif; ?>
                        <?php if ($boleh_hapus): ?>
                            <form
                                method="POST"
                                action="laporan.php"
                                class="form-inline"
                                onsubmit="return konfirmasiHapusForm(this, 'Yakin ingin menghapus laporan ini?')"
                            >
                                <input type="hidden" name="aksi" value="hapus">
                                <input type="hidden" name="id" value="<?php echo (int) $data['id_laporan']; ?>">
                                <input type="hidden" name="kembali" value="laporan.php">
                                <button type="submit" class="btn btn-bahaya">Hapus Laporan</button>
                            </form>
                        <?php endif; ?>
                    </div>
                <?php endif; ?>
            </div>
        </section>

        <div>
            <section class="kartu <?php echo $is_admin ? '' : 'mb-0'; ?>">
                <div class="kartu-header">
                    <h3 class="kartu-judul">Informasi Pelapor &amp; Kontak</h3>
                </div>
                <div class="kartu-body">
                    <div class="kontak-opsi-judul">Opsi 1 &mdash; Kontak Pelapor (Mahasiswa)</div>

                    <div class="info-kontak-blok">
                        <div class="teks-redup teks-kecil mb-1">Nama Lengkap</div>
                        <div class="teks-tebal"><?php echo aman($data['nama_pelapor']); ?></div>
                    </div>
                    <div class="info-kontak-blok">
                        <div class="teks-redup teks-kecil mb-1">NIM / Identitas</div>
                        <div class="teks-tebal angka-tabular"><?php echo aman($data['nim_pelapor']); ?></div>
                    </div>
                    <div class="info-kontak-blok mb-3">
                        <div class="teks-redup teks-kecil mb-1">Kontak (HP / WhatsApp / Email)</div>
                        <div class="teks-tebal angka-tabular"><?php echo aman($kontak_pelapor); ?></div>
                    </div>

                    <?php if ($link_wa_pel !== ''): ?>
                        <a href="<?php echo aman($link_wa_pel); ?>" target="_blank" rel="noopener" class="btn btn-hijau btn-penuh">
                            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path>
                            </svg>
                            Hubungi Pelapor via WhatsApp
                        </a>
                    <?php elseif ($is_email): ?>
                        <a href="mailto:<?php echo aman($kontak_pelapor); ?>?subject=<?php echo urlencode('Klaim Laporan #' . $data['id_laporan'] . ' - ' . $data['nama_barang']); ?>" class="btn btn-utama btn-penuh">
                            Hubungi Pelapor via Email
                        </a>
                    <?php endif; ?>

                    <hr class="pemisah-kontak">

                    <div class="kontak-opsi-judul">Opsi 2 &mdash; Kontak Admin Cadangan</div>
                    <p class="teks-kecil teks-redup mb-2" style="line-height: 1.5;">
                        Jika HP pelapor rusak, nomor tidak aktif, atau WhatsApp pelapor sulit dihubungi, silakan hubungi Admin FindIt di bawah ini untuk bantuan verifikasi dan klaim barang.
                    </p>
                    <div class="info-kontak-blok info-kontak-admin mb-3">
                        <div class="teks-redup teks-kecil mb-1">Nomor WhatsApp Admin FindIt</div>
                        <div class="teks-tebal angka-tabular"><?php echo aman($nomor_admin_tampil); ?></div>
                    </div>

                    <a href="<?php echo aman($link_wa_admin); ?>" target="_blank" rel="noopener" class="btn btn-gelap btn-penuh">
                        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path>
                        </svg>
                        Hubungi Admin via WhatsApp
                    </a>
                </div>
            </section>

            <?php if ($is_admin): ?>
                <section class="kartu mb-0">
                    <div class="kartu-header">
                        <h3 class="kartu-judul">Verifikasi &amp; Status Admin</h3>
                    </div>
                    <div class="kartu-body">
                        <form
                            method="POST"
                            action="detail_laporan.php?id=<?php echo (int) $data['id_laporan']; ?>"
                            data-status-lama="<?php echo aman($data['status']); ?>"
                            onsubmit="return konfirmasiUbahStatusAdmin(this, 'status_baru')"
                        >
                            <input type="hidden" name="id_laporan" value="<?php echo (int) $data['id_laporan']; ?>">
                            <input type="hidden" name="verifikasi_admin" value="1">

                            <div class="form-grup">
                                <label for="status_verifikasi" class="form-label">Keputusan Verifikasi <span class="wajib">*</span></label>
                                <select id="status_verifikasi" name="status_verifikasi" class="form-select">
                                    <option value="Valid" <?php echo $verifikasi_item === 'Valid' ? 'selected' : ''; ?>>Valid (Tampilkan di Beranda)</option>
                                    <option value="Menunggu" <?php echo $verifikasi_item === 'Menunggu' ? 'selected' : ''; ?>>Menunggu Verifikasi</option>
                                    <option value="Tidak Valid" <?php echo $verifikasi_item === 'Tidak Valid' ? 'selected' : ''; ?>>Tidak Valid (Perlu Perbaikan Mahasiswa)</option>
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
                                <div class="teks-kecil teks-redup mt-2">Notifikasi hasil verifikasi atau perubahan status akan dikirim ke mahasiswa pilihan Anda.</div>
                            </div>

                            <div class="form-grup">
                                <label for="catatan_admin" class="form-label">Catatan Admin (Wajib jika Tidak Valid)</label>
                                <textarea id="catatan_admin" name="catatan_admin" rows="2" class="form-textarea" maxlength="255" placeholder="Wajib diisi jika ditandai Tidak Valid..."><?php echo aman($data['catatan_admin'] ?? ''); ?></textarea>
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
                <h3 class="kartu-judul">Kemungkinan Kecocokan (Pencocokan Pintar)</h3>
                <span class="teks-kecil teks-redup">
                    Menampilkan hingga 3 laporan <strong><?php echo aman($tipe_lawan); ?></strong> aktif &amp; valid berdasarkan kategori <strong><?php echo aman($data['nama_kategori']); ?></strong> atau kemiripan kata kunci
                </span>
            </div>
            <span class="badge badge-aktif"><?php echo count($daftar_cocok); ?> Saran</span>
        </div>
        <div class="kartu-body">
            <?php if (count($daftar_cocok) === 0): ?>
                <p class="teks-redup teks-kecil mb-0">
                    Belum ada kemungkinan kecocokan untuk laporan <?php echo aman(strtolower($tipe_lawan)); ?> yang aktif &amp; valid saat ini.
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
                                <div class="produk-kategori"><?php echo aman($cocok['nama_kategori']); ?></div>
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
<?php endif; ?>

<?php require_once 'includes/footer.php'; ?>
