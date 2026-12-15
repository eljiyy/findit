<?php
// ============================================================================
// FILE: pelapor.php
// Fungsi: Halaman CRUD Data Master Pelapor (Khusus Petugas/Admin).
//         Dilengkapi pencarian pelapor & proteksi relasi Foreign Key.
// ============================================================================

require_once 'koneksi.php';
cek_admin();

// ============================================================================
// A. PROSES HAPUS PELAPOR (Dengan Pengecekan Relasi Foreign Key)
// ============================================================================
if (isset($_GET['hapus'])) {
    $id_hapus = (int) $_GET['hapus'];

    $res_cek  = mysqli_query($koneksi, "SELECT COUNT(*) AS total FROM laporan_barang WHERE id_pelapor = $id_hapus");
    $data_cek = mysqli_fetch_assoc($res_cek);
    $terpakai = (int) $data_cek['total'];

    if ($terpakai > 0) {
        $_SESSION['gagal'] = "Data tidak dapat dihapus karena masih digunakan pada laporan barang.";
    } else {
        $hapus = mysqli_query($koneksi, "DELETE FROM pelapor WHERE id_pelapor = $id_hapus");
        if ($hapus) {
            $_SESSION['sukses'] = "Data pelapor berhasil dihapus.";
        } else {
            $_SESSION['gagal'] = "Gagal menghapus data pelapor.";
        }
    }

    header("Location: pelapor.php");
    exit;
}

// ============================================================================
// B. PROSES TAMBAH ATAU UBAH PELAPOR (Method POST)
// ============================================================================
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $id_pelapor = isset($_POST['id_pelapor']) ? (int) $_POST['id_pelapor'] : 0;
    $nama       = isset($_POST['nama']) ? trim($_POST['nama']) : '';
    $nim        = isset($_POST['nim']) ? trim($_POST['nim']) : '';
    $kontak     = isset($_POST['kontak']) ? trim($_POST['kontak']) : '';

    if ($nama === '' || $nim === '' || $kontak === '') {
        $_SESSION['gagal'] = "Nama lengkap, NIM, dan Kontak pelapor wajib diisi!";
    } elseif (!validasi_kontak($kontak)) {
        $_SESSION['gagal'] = "Nomor HP / WhatsApp tidak valid! Masukkan 9 s.d. 15 digit angka.";
    } else {
        $nama_aman   = mysqli_real_escape_string($koneksi, $nama);
        $nim_aman    = mysqli_real_escape_string($koneksi, $nim);
        $kontak_aman = mysqli_real_escape_string($koneksi, $kontak);

        // Cek apakah NIM sudah terdaftar di data pelapor lain
        $res_dup = mysqli_query(
            $koneksi,
            "SELECT id_pelapor FROM pelapor WHERE nim = '$nim_aman' AND id_pelapor <> $id_pelapor LIMIT 1"
        );

        if (mysqli_num_rows($res_dup) > 0) {
            $_SESSION['gagal'] = "NIM '$nim' sudah terdaftar pada data pelapor lain.";
        } elseif ($id_pelapor > 0) {
            // Mode UBAH data pelapor
            $sql_ubah = "UPDATE pelapor SET nama = '$nama_aman', nim = '$nim_aman', kontak = '$kontak_aman' WHERE id_pelapor = $id_pelapor";
            if (mysqli_query($koneksi, $sql_ubah)) {
                $_SESSION['sukses'] = "Data pelapor '$nama' berhasil diperbarui.";
            } else {
                $_SESSION['gagal'] = "Gagal memperbarui data pelapor.";
            }
        } else {
            // Mode TAMBAH pelapor baru
            $sql_tambah = "INSERT INTO pelapor (nama, nim, kontak) VALUES ('$nama_aman', '$nim_aman', '$kontak_aman')";
            if (mysqli_query($koneksi, $sql_tambah)) {
                $_SESSION['sukses'] = "Data pelapor baru '$nama' berhasil ditambahkan.";
            } else {
                $_SESSION['gagal'] = "Gagal menambahkan data pelapor.";
            }
        }
    }

    header("Location: pelapor.php");
    exit;
}

// ============================================================================
// C. CEK MODE EDIT (?edit=...) & AMBIL DAFTAR PELAPOR
// ============================================================================
$data_edit = null;
if (isset($_GET['edit'])) {
    $id_edit   = (int) $_GET['edit'];
    $res_edit  = mysqli_query($koneksi, "SELECT * FROM pelapor WHERE id_pelapor = $id_edit LIMIT 1");
    $data_edit = mysqli_fetch_assoc($res_edit);
}

$cari = isset($_GET['cari']) ? trim($_GET['cari']) : '';

$sql_pelapor = "SELECT pelapor.*, COUNT(laporan_barang.id_laporan) AS jumlah_laporan
                FROM pelapor
                LEFT JOIN laporan_barang ON pelapor.id_pelapor = laporan_barang.id_pelapor";

if ($cari !== '') {
    $cari_aman    = mysqli_real_escape_string($koneksi, $cari);
    $sql_pelapor .= " WHERE pelapor.nama LIKE '%$cari_aman%' OR pelapor.nim LIKE '%$cari_aman%' OR pelapor.kontak LIKE '%$cari_aman%'";
}

$sql_pelapor .= " GROUP BY pelapor.id_pelapor, pelapor.nama, pelapor.nim, pelapor.kontak ORDER BY pelapor.id_pelapor ASC";
$res_list     = mysqli_query($koneksi, $sql_pelapor);

$judul_halaman = "Master Data Pelapor";
require_once 'includes/header.php';
?>

<div class="header-halaman">
    <div>
        <h2>Data Master — Pelapor</h2>
        <p class="subjudul">Kelola data mahasiswa/petugas pelapor barang hilang dan temuan.</p>
    </div>
    <a href="kategori.php" class="btn btn-sekunder btn-kecil">&larr; Buka Master Kategori Barang</a>
</div>

<div class="grid-master">
    <section class="kartu">
        <div class="kartu-header">
            <h3 class="kartu-judul">
                <?php echo $data_edit ? 'Ubah Data Pelapor #' . (int) $data_edit['id_pelapor'] : 'Tambah Pelapor Baru'; ?>
            </h3>
        </div>
        <div class="kartu-body">
            <form method="POST" action="pelapor.php" onsubmit="return validasiForm(this)">
                <input type="hidden" name="id_pelapor" value="<?php echo $data_edit ? (int) $data_edit['id_pelapor'] : 0; ?>">

                <div class="form-grup">
                    <label for="nama" class="form-label">Nama Lengkap <span class="wajib">*</span></label>
                    <input
                        type="text"
                        id="nama"
                        name="nama"
                        class="form-input"
                        placeholder="Contoh: Yusuf Fauzi"
                        value="<?php echo $data_edit ? aman($data_edit['nama']) : ''; ?>"
                        required
                    >
                </div>

                <div class="form-grup">
                    <label for="nim" class="form-label">NIM / Identitas <span class="wajib">*</span></label>
                    <input
                        type="text"
                        id="nim"
                        name="nim"
                        class="form-input"
                        placeholder="Contoh: 3312601057"
                        value="<?php echo $data_edit ? aman($data_edit['nim']) : ''; ?>"
                        required
                    >
                </div>

                <div class="form-grup">
                    <label for="kontak" class="form-label">No. HP / WhatsApp <span class="wajib">*</span></label>
                    <input
                        type="text"
                        id="kontak"
                        name="kontak"
                        class="form-input"
                        placeholder="Contoh: 081277665544"
                        value="<?php echo $data_edit ? aman($data_edit['kontak']) : ''; ?>"
                        required
                    >
                </div>

                <div class="grup-tombol">
                    <button type="submit" class="btn btn-utama">
                        <?php echo $data_edit ? 'Simpan Perubahan' : '+ Tambah Pelapor'; ?>
                    </button>
                    <?php if ($data_edit): ?>
                        <a href="pelapor.php" class="btn btn-sekunder">Batal</a>
                    <?php endif; ?>
                </div>
            </form>
        </div>
    </section>

    <section class="kartu">
        <div class="kartu-header">
            <h3 class="kartu-judul">Daftar Pelapor Terdaftar</h3>
            <form method="GET" action="pelapor.php" class="baris-cari-kecil">
                <input
                    type="text"
                    name="cari"
                    class="form-input"
                    style="width: 190px; padding: 5px 10px;"
                    placeholder="Cari nama / NIM..."
                    value="<?php echo aman($cari); ?>"
                >
                <button type="submit" class="btn btn-gelap btn-kecil">Cari</button>
                <?php if ($cari !== ''): ?>
                    <a href="pelapor.php" class="btn btn-sekunder btn-kecil">Reset</a>
                <?php endif; ?>
            </form>
        </div>
        <div class="tabel-responsif">
            <table class="tabel-data">
                <thead>
                    <tr>
                        <th>No</th>
                        <th>Nama Pelapor</th>
                        <th>NIM</th>
                        <th>Kontak</th>
                        <th class="teks-tengah">Laporan</th>
                        <th class="teks-kanan">Aksi</th>
                    </tr>
                </thead>
                <tbody>
                    <?php if (mysqli_num_rows($res_list) === 0): ?>
                        <tr>
                            <td colspan="6" class="teks-tengah teks-redup teks-tebal">Data tidak ditemukan</td>
                        </tr>
                    <?php else: ?>
                        <?php
                        $no = 1;
                        while ($row = mysqli_fetch_assoc($res_list)):
                        ?>
                            <tr>
                                <td><?php echo $no++; ?></td>
                                <td class="teks-tebal"><?php echo aman($row['nama']); ?></td>
                                <td><?php echo aman($row['nim']); ?></td>
                                <td><?php echo aman($row['kontak']); ?></td>
                                <td class="teks-tengah">
                                    <span class="badge badge-ditutup">
                                        <?php echo (int) $row['jumlah_laporan']; ?>
                                    </span>
                                </td>
                                <td class="teks-kanan tanpa-putus">
                                    <a href="pelapor.php?edit=<?php echo (int) $row['id_pelapor']; ?>" class="btn btn-edit btn-kecil">Edit</a>
                                    <a
                                        href="pelapor.php?hapus=<?php echo (int) $row['id_pelapor']; ?>"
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
