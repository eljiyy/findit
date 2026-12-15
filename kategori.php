<?php
// ============================================================================
// FILE: kategori.php
// Fungsi: Halaman CRUD Data Master Kategori Barang (Khusus Petugas/Admin).
//         Dilengkapi proteksi hapus jika kategori masih dipakai laporan.
// ============================================================================

require_once 'koneksi.php';
cek_admin();

// ============================================================================
// A. PROSES HAPUS KATEGORI (Dengan Pengecekan Relasi Foreign Key)
// ============================================================================
if (isset($_GET['hapus'])) {
    $id_hapus = (int) $_GET['hapus'];

    // 1. Hitung berapa laporan yang masih memakai kategori ini
    $res_cek  = mysqli_query($koneksi, "SELECT COUNT(*) AS total FROM laporan_barang WHERE id_kategori = $id_hapus");
    $data_cek = mysqli_fetch_assoc($res_cek);
    $terpakai = (int) $data_cek['total'];

    if ($terpakai > 0) {
        $_SESSION['gagal'] = "Data tidak dapat dihapus karena masih digunakan pada laporan barang.";
    } else {
        $hapus = mysqli_query($koneksi, "DELETE FROM kategori_barang WHERE id_kategori = $id_hapus");
        if ($hapus) {
            $_SESSION['sukses'] = "Kategori barang berhasil dihapus.";
        } else {
            $_SESSION['gagal'] = "Gagal menghapus kategori barang.";
        }
    }

    header("Location: kategori.php");
    exit;
}

// ============================================================================
// B. PROSES TAMBAH ATAU UBAH KATEGORI (Method POST)
// ============================================================================
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $id_kategori   = isset($_POST['id_kategori']) ? (int) $_POST['id_kategori'] : 0;
    $nama_kategori = isset($_POST['nama_kategori']) ? trim($_POST['nama_kategori']) : '';

    if ($nama_kategori === '') {
        $_SESSION['gagal'] = "Nama kategori barang wajib diisi!";
    } else {
        $nama_aman = mysqli_real_escape_string($koneksi, $nama_kategori);

        // Cek duplikat nama kategori
        $res_dup = mysqli_query(
            $koneksi,
            "SELECT id_kategori FROM kategori_barang WHERE LOWER(nama_kategori) = LOWER('$nama_aman') AND id_kategori <> $id_kategori LIMIT 1"
        );

        if (mysqli_num_rows($res_dup) > 0) {
            $_SESSION['gagal'] = "Nama kategori '$nama_kategori' sudah terdaftar.";
        } elseif ($id_kategori > 0) {
            // Mode UBAH kategori
            $ubah = mysqli_query($koneksi, "UPDATE kategori_barang SET nama_kategori = '$nama_aman' WHERE id_kategori = $id_kategori");
            if ($ubah) {
                $_SESSION['sukses'] = "Kategori berhasil diperbarui menjadi '$nama_kategori'.";
            } else {
                $_SESSION['gagal'] = "Gagal memperbarui kategori.";
            }
        } else {
            // Mode TAMBAH kategori baru
            $tambah = mysqli_query($koneksi, "INSERT INTO kategori_barang (nama_kategori) VALUES ('$nama_aman')");
            if ($tambah) {
                $_SESSION['sukses'] = "Kategori baru '$nama_kategori' berhasil ditambahkan.";
            } else {
                $_SESSION['gagal'] = "Gagal menambahkan kategori baru.";
            }
        }
    }

    header("Location: kategori.php");
    exit;
}

// ============================================================================
// C. CEK MODE EDIT (?edit=...) & AMBIL DAFTAR KATEGORI
// ============================================================================
$data_edit = null;
if (isset($_GET['edit'])) {
    $id_edit   = (int) $_GET['edit'];
    $res_edit  = mysqli_query($koneksi, "SELECT * FROM kategori_barang WHERE id_kategori = $id_edit LIMIT 1");
    $data_edit = mysqli_fetch_assoc($res_edit);
}

$sql_list = "SELECT kategori_barang.id_kategori, kategori_barang.nama_kategori,
                    COUNT(laporan_barang.id_laporan) AS jumlah_laporan
             FROM kategori_barang
             LEFT JOIN laporan_barang ON kategori_barang.id_kategori = laporan_barang.id_kategori
             GROUP BY kategori_barang.id_kategori, kategori_barang.nama_kategori
             ORDER BY kategori_barang.id_kategori ASC";
$res_list = mysqli_query($koneksi, $sql_list);

$judul_halaman = "Master Kategori Barang";
require_once 'includes/header.php';
?>

<div class="header-halaman">
    <div>
        <h2>Data Master — Kategori Barang</h2>
        <p class="subjudul">Kelola daftar kategori untuk pengelompokan laporan barang hilang &amp; ditemukan.</p>
    </div>
    <a href="pelapor.php" class="btn btn-sekunder btn-kecil">Buka Master Data Pelapor &rarr;</a>
</div>

<div class="grid-master">
    <section class="kartu">
        <div class="kartu-header">
            <h3 class="kartu-judul">
                <?php echo $data_edit ? 'Ubah Kategori #' . (int) $data_edit['id_kategori'] : 'Tambah Kategori Baru'; ?>
            </h3>
        </div>
        <div class="kartu-body">
            <form method="POST" action="kategori.php" onsubmit="return validasiForm(this)">
                <input type="hidden" name="id_kategori" value="<?php echo $data_edit ? (int) $data_edit['id_kategori'] : 0; ?>">

                <div class="form-grup">
                    <label for="nama_kategori" class="form-label">Nama Kategori <span class="wajib">*</span></label>
                    <input
                        type="text"
                        id="nama_kategori"
                        name="nama_kategori"
                        class="form-input"
                        placeholder="Contoh: Elektronik, Kunci, Aksesoris"
                        value="<?php echo $data_edit ? aman($data_edit['nama_kategori']) : ''; ?>"
                        required
                    >
                </div>

                <div class="grup-tombol">
                    <button type="submit" class="btn btn-utama">
                        <?php echo $data_edit ? 'Simpan Perubahan' : '+ Tambah Kategori'; ?>
                    </button>
                    <?php if ($data_edit): ?>
                        <a href="kategori.php" class="btn btn-sekunder">Batal</a>
                    <?php endif; ?>
                </div>
            </form>
        </div>
    </section>

    <section class="kartu">
        <div class="kartu-header">
            <h3 class="kartu-judul">Daftar Kategori Terdaftar</h3>
        </div>
        <div class="tabel-responsif">
            <table class="tabel-data">
                <thead>
                    <tr>
                        <th style="width: 60px;">No</th>
                        <th>Nama Kategori</th>
                        <th class="teks-tengah">Digunakan Laporan</th>
                        <th class="teks-kanan">Aksi</th>
                    </tr>
                </thead>
                <tbody>
                    <?php if (mysqli_num_rows($res_list) === 0): ?>
                        <tr>
                            <td colspan="4" class="teks-tengah teks-redup">Data tidak ditemukan</td>
                        </tr>
                    <?php else: ?>
                        <?php
                        $no = 1;
                        while ($row = mysqli_fetch_assoc($res_list)):
                        ?>
                            <tr>
                                <td><?php echo $no++; ?></td>
                                <td class="teks-tebal"><?php echo aman($row['nama_kategori']); ?></td>
                                <td class="teks-tengah">
                                    <span class="badge badge-ditutup">
                                        <?php echo (int) $row['jumlah_laporan']; ?> laporan
                                    </span>
                                </td>
                                <td class="teks-kanan tanpa-putus">
                                    <a href="kategori.php?edit=<?php echo (int) $row['id_kategori']; ?>" class="btn btn-edit btn-kecil">Edit</a>
                                    <a
                                        href="kategori.php?hapus=<?php echo (int) $row['id_kategori']; ?>"
                                        class="btn btn-bahaya btn-kecil"
                                        onclick="return konfirmasiHapus('Yakin ingin menghapus data ini?')"
                                    >Hapus</a>
                                </td>
                            </tr>
                        <?php endwhile; ?>
                    <?php endif; ?>
                </tbody>
            </table>
        </div>
    </section>
</div>

<?php require_once 'includes/footer.php'; ?>
