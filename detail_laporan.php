<?php
// ============================================================================
// FILE: detail_laporan.php
// Fungsi: Menampilkan detail lengkap laporan barang, tombol WhatsApp pelapor,
//         dan form cepat ubah status laporan khusus untuk Petugas/Admin.
// ============================================================================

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

// ============================================================================
// A. PROSES CEPAT UBAH STATUS LAPORAN (Khusus Petugas / Admin)
// ============================================================================
$daftar_status = ['Aktif', 'Cocok/Ditemukan', 'Dikembalikan', 'Ditutup'];

if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['ubah_status_cepat'])) {
    if (!$is_admin) {
        $_SESSION['gagal'] = "Hanya Petugas/Admin yang dapat memperbarui status laporan.";
    } else {
        $status_baru = isset($_POST['status_baru']) ? trim($_POST['status_baru']) : '';
        if (!in_array($status_baru, $daftar_status, true)) {
            $_SESSION['gagal'] = "Pilihan status tidak valid.";
        } else {
            $status_aman = mysqli_real_escape_string($koneksi, $status_baru);
            $ubah = mysqli_query($koneksi, "UPDATE laporan_barang SET status = '$status_aman' WHERE id_laporan = $id_laporan");
            if ($ubah) {
                $_SESSION['sukses'] = "Status laporan berhasil diperbarui menjadi '$status_baru'.";
            } else {
                $_SESSION['gagal'] = "Gagal memperbarui status laporan.";
            }
        }
    }

    header("Location: detail_laporan.php?id=" . $id_laporan);
    exit;
}

// ============================================================================
// B. AMBIL DETAIL LAPORAN DARI DATABASE (JOIN KATEGORI & PELAPOR)
// ============================================================================
$sql_detail = "SELECT laporan_barang.*, kategori_barang.nama_kategori,
                      pelapor.nama AS nama_pelapor, pelapor.nim AS nim_pelapor, pelapor.kontak AS kontak_pelapor
               FROM laporan_barang
               JOIN kategori_barang ON laporan_barang.id_kategori = kategori_barang.id_kategori
               JOIN pelapor ON laporan_barang.id_pelapor = pelapor.id_pelapor
               WHERE laporan_barang.id_laporan = $id_laporan
               LIMIT 1";
$res_detail = mysqli_query($koneksi, $sql_detail);
$data       = mysqli_fetch_assoc($res_detail);

if (!$data) {
    $_SESSION['gagal'] = "Data laporan tidak ditemukan.";
    header("Location: laporan.php");
    exit;
}

// Siapkan link WhatsApp otomatis (08xxx diubah menjadi 628xxx)
$nomor_wa = format_nomor_wa($data['kontak_pelapor']);
$pesan_wa = "Halo " . $data['nama_pelapor'] . ", saya melihat laporan " . $data['tipe'] .
            " '" . $data['nama_barang'] . "' di aplikasi FindIt Kampus Polibatam.";
$link_wa  = $nomor_wa !== '' ? "https://wa.me/" . $nomor_wa . "?text=" . urlencode($pesan_wa) : "";

$boleh_kelola = $is_admin || ($nim_user !== '' && $data['nim_pelapor'] === $nim_user);

$judul_halaman = "Detail Laporan #" . $data['id_laporan'];
require_once 'includes/header.php';
?>

<div class="header-halaman">
    <div>
        <h2>Detail Laporan Barang #<?php echo (int) $data['id_laporan']; ?></h2>
        <p class="subjudul">Informasi lengkap barang dan kontak pelapor terdaftar.</p>
    </div>
    <a href="laporan.php" class="btn btn-sekunder btn-kecil">&larr; Kembali ke Daftar</a>
</div>

<div class="grid-detail">
    <!-- Kolom Kiri: Detail Barang -->
    <section class="kartu">
        <div class="kartu-header">
            <h3 class="kartu-judul"><?php echo aman($data['nama_barang']); ?></h3>
            <div class="grup-tombol">
                <?php echo badge_tipe($data['tipe']); ?>
                <?php echo badge_status($data['status']); ?>
            </div>
        </div>
        <div class="kartu-body">
            <table class="tabel-data tabel-detail tabel-bergaris">
                <tbody>
                    <tr>
                        <th>ID Laporan</th>
                        <td>#<?php echo (int) $data['id_laporan']; ?></td>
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
                        <th>Status Penyelesaian</th>
                        <td><?php echo badge_status($data['status']); ?></td>
                    </tr>
                    <tr>
                        <th>Ciri-Ciri / Keterangan</th>
                        <td><?php echo nl2br(aman($data['ciri'])); ?></td>
                    </tr>
                </tbody>
            </table>

            <?php if ($boleh_kelola): ?>
                <div class="grup-tombol mt-3">
                    <a href="edit_laporan.php?id=<?php echo (int) $data['id_laporan']; ?>" class="btn btn-edit">Edit Laporan</a>
                    <a
                        href="laporan.php?aksi=hapus&id=<?php echo (int) $data['id_laporan']; ?>"
                        class="btn btn-bahaya"
                        onclick="return konfirmasiHapus('Yakin ingin menghapus data ini?')"
                    >Hapus Laporan</a>
                </div>
            <?php endif; ?>
        </div>
    </section>

    <!-- Kolom Kanan: Data Pelapor, WhatsApp & Panel Status Admin -->
    <div>
        <section class="kartu">
            <div class="kartu-header">
                <h3 class="kartu-judul">Informasi Pelapor</h3>
            </div>
            <div class="kartu-body">
                <div class="mb-2">
                    <div class="teks-redup teks-kecil">Nama Lengkap</div>
                    <div class="teks-tebal"><?php echo aman($data['nama_pelapor']); ?></div>
                </div>
                <div class="mb-2">
                    <div class="teks-redup teks-kecil">NIM / Identitas</div>
                    <div class="teks-tebal"><?php echo aman($data['nim_pelapor']); ?></div>
                </div>
                <div class="mb-3">
                    <div class="teks-redup teks-kecil">Kontak (HP / WhatsApp)</div>
                    <div class="teks-tebal"><?php echo aman($data['kontak_pelapor']); ?></div>
                </div>

                <?php if ($link_wa !== ''): ?>
                    <a href="<?php echo aman($link_wa); ?>" target="_blank" class="btn btn-hijau btn-penuh">
                        Hubungi Pelapor via WhatsApp
                    </a>
                <?php endif; ?>
            </div>
        </section>

        <?php if ($is_admin): ?>
            <section class="kartu">
                <div class="kartu-header">
                    <h3 class="kartu-judul">Ubah Status Laporan (Petugas)</h3>
                </div>
                <div class="kartu-body">
                    <form method="POST" action="detail_laporan.php?id=<?php echo (int) $data['id_laporan']; ?>">
                        <input type="hidden" name="id_laporan" value="<?php echo (int) $data['id_laporan']; ?>">
                        <input type="hidden" name="ubah_status_cepat" value="1">

                        <div class="form-grup">
                            <label for="status_baru" class="form-label">Pilih Status Baru</label>
                            <select id="status_baru" name="status_baru" class="form-select">
                                <?php foreach ($daftar_status as $st): ?>
                                    <option value="<?php echo aman($st); ?>" <?php echo $data['status'] === $st ? 'selected' : ''; ?>>
                                        <?php echo aman($st); ?>
                                    </option>
                                <?php endforeach; ?>
                            </select>
                        </div>

                        <button type="submit" class="btn btn-utama btn-penuh">Simpan Status</button>
                    </form>
                </div>
            </section>
        <?php endif; ?>
    </div>
</div>

<?php require_once 'includes/footer.php'; ?>
