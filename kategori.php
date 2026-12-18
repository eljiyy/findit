<?php
require_once 'koneksi.php';
wajib_admin();

if (isset($_GET['aksi']) && $_GET['aksi'] === 'hapus') {
    $_SESSION['gagal'] = "Tindakan hapus harus dilakukan melalui tombol hapus resmi.";
    header("Location: kategori.php");
    exit;
}

if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['aksi']) && $_POST['aksi'] === 'hapus') {
    $id_hapus = isset($_POST['id']) ? (int) $_POST['id'] : 0;

    if ($id_hapus <= 0) {
        $_SESSION['gagal'] = "ID kategori tidak valid.";
    } else {
        $stmt_cek = mysqli_prepare($koneksi, "SELECT nama_kategori FROM kategori_barang WHERE id_kategori = ? LIMIT 1");
        mysqli_stmt_bind_param($stmt_cek, "i", $id_hapus);
        mysqli_stmt_execute($stmt_cek);
        $data_kat = mysqli_fetch_assoc(mysqli_stmt_get_result($stmt_cek));
        mysqli_stmt_close($stmt_cek);

        if (!$data_kat) {
            $_SESSION['gagal'] = "Data kategori tidak ditemukan.";
        } else {
            // cegah penghapusan jika kategori masih dipakai oleh laporan barang
            $stmt_pakai = mysqli_prepare($koneksi, "SELECT COUNT(*) AS total FROM laporan_barang WHERE id_kategori = ?");
            mysqli_stmt_bind_param($stmt_pakai, "i", $id_hapus);
            mysqli_stmt_execute($stmt_pakai);
            $jml_pakai = (int) (mysqli_fetch_assoc(mysqli_stmt_get_result($stmt_pakai))['total'] ?? 0);
            mysqli_stmt_close($stmt_pakai);

            if ($jml_pakai > 0) {
                $_SESSION['gagal'] = "Kategori '" . $data_kat['nama_kategori'] . "' tidak dapat dihapus karena masih digunakan oleh {$jml_pakai} laporan barang.";
            } else {
                $stmt_hapus = mysqli_prepare($koneksi, "DELETE FROM kategori_barang WHERE id_kategori = ?");
                mysqli_stmt_bind_param($stmt_hapus, "i", $id_hapus);
                $hapus = mysqli_stmt_execute($stmt_hapus);
                mysqli_stmt_close($stmt_hapus);

                if ($hapus) {
                    catat_notifikasi(
                        $koneksi,
                        $_SESSION['id_user'],
                        'hapus',
                        "Anda menghapus kategori barang '" . $data_kat['nama_kategori'] . "' dari daftar Data Master karena sudah tidak digunakan oleh laporan mana pun.",
                        "kategori.php",
                        "Kategori Barang Dihapus — " . $data_kat['nama_kategori']
                    );
                    $_SESSION['sukses'] = "Kategori '" . $data_kat['nama_kategori'] . "' berhasil dihapus.";
                } else {
                    $_SESSION['gagal'] = "Gagal menghapus kategori barang.";
                }
            }
        }
    }

    header("Location: kategori.php");
    exit;
}

$error         = "";
$mode_edit     = false;
$id_edit       = 0;
$nama_kategori = "";

if (isset($_GET['edit'])) {
    $id_edit = (int) $_GET['edit'];
    if ($id_edit > 0) {
        $stmt_get = mysqli_prepare($koneksi, "SELECT id_kategori, nama_kategori FROM kategori_barang WHERE id_kategori = ? LIMIT 1");
        mysqli_stmt_bind_param($stmt_get, "i", $id_edit);
        mysqli_stmt_execute($stmt_get);
        $row_edit = mysqli_fetch_assoc(mysqli_stmt_get_result($stmt_get));
        mysqli_stmt_close($stmt_get);

        if ($row_edit) {
            $mode_edit     = true;
            $nama_kategori = $row_edit['nama_kategori'];
        } else {
            $_SESSION['gagal'] = "Kategori yang akan diubah tidak ditemukan.";
            header("Location: kategori.php");
            exit;
        }
    }
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $aksi          = isset($_POST['aksi']) ? $_POST['aksi'] : 'tambah';
    $nama_kategori = isset($_POST['nama_kategori']) ? trim($_POST['nama_kategori']) : '';
    $id_edit       = isset($_POST['id_kategori']) ? (int) $_POST['id_kategori'] : 0;
    $mode_edit     = ($aksi === 'edit');

    if ($nama_kategori === '') {
        $error = "Nama kategori wajib diisi.";
    } elseif (strlen($nama_kategori) > 50) {
        $error = "Nama kategori maksimal 50 karakter.";
    } elseif ($mode_edit && $id_edit <= 0) {
        $error = "ID kategori tidak valid.";
    } else {
        $id_kecuali = $mode_edit ? $id_edit : 0;
        $stmt_dup   = mysqli_prepare($koneksi, "SELECT id_kategori FROM kategori_barang WHERE LOWER(nama_kategori) = LOWER(?) AND (? = 0 OR id_kategori <> ?) LIMIT 1");
        mysqli_stmt_bind_param($stmt_dup, "sii", $nama_kategori, $id_kecuali, $id_kecuali);
        mysqli_stmt_execute($stmt_dup);
        $ada_dup = mysqli_num_rows(mysqli_stmt_get_result($stmt_dup)) > 0;
        mysqli_stmt_close($stmt_dup);

        if ($ada_dup) {
            $error = "Kategori sudah ada! Nama '$nama_kategori' sudah terdaftar sebelumnya.";
        } elseif ($mode_edit) {
            $stmt_upd = mysqli_prepare($koneksi, "UPDATE kategori_barang SET nama_kategori = ? WHERE id_kategori = ?");
            mysqli_stmt_bind_param($stmt_upd, "si", $nama_kategori, $id_edit);
            $ok = mysqli_stmt_execute($stmt_upd);
            mysqli_stmt_close($stmt_upd);

            if ($ok) {
                catat_notifikasi(
                    $koneksi,
                    $_SESSION['id_user'],
                    'edit',
                    "Anda memperbarui nama kategori barang pada Data Master menjadi '{$nama_kategori}'. Perubahan ini langsung berlaku di formulir dan filter katalog.",
                    "kategori.php",
                    "Kategori Diperbarui — {$nama_kategori}"
                );
                $_SESSION['sukses'] = "Kategori diperbarui menjadi '$nama_kategori'.";
                header("Location: kategori.php");
                exit;
            } else {
                $error = "Gagal memperbarui kategori barang ke database.";
            }
        } else {
            $stmt_ins = mysqli_prepare($koneksi, "INSERT INTO kategori_barang (nama_kategori) VALUES (?)");
            mysqli_stmt_bind_param($stmt_ins, "s", $nama_kategori);
            $ok = mysqli_stmt_execute($stmt_ins);
            mysqli_stmt_close($stmt_ins);

            if ($ok) {
                catat_notifikasi(
                    $koneksi,
                    $_SESSION['id_user'],
                    'tambah',
                    "Anda menambahkan kategori barang baru '{$nama_kategori}' ke Data Master. Kategori tersebut kini dapat dipilih saat membuat laporan.",
                    "kategori.php",
                    "Kategori Ditambahkan — {$nama_kategori}"
                );
                $_SESSION['sukses'] = "Kategori ditambahkan: '$nama_kategori' berhasil disimpan ke daftar.";
                header("Location: kategori.php");
                exit;
            } else {
                $error = "Gagal menyimpan kategori barang ke database.";
            }
        }
    }
}

$q    = isset($_GET['q']) ? trim($_GET['q']) : '';
$pola = '%' . $q . '%';

$sql_daftar = "SELECT kategori_barang.id_kategori, kategori_barang.nama_kategori,
                      COUNT(laporan_barang.id_laporan) AS jumlah_laporan
               FROM kategori_barang
               LEFT JOIN laporan_barang ON kategori_barang.id_kategori = laporan_barang.id_kategori
               WHERE (? = '' OR kategori_barang.nama_kategori LIKE ?)
               GROUP BY kategori_barang.id_kategori, kategori_barang.nama_kategori
               ORDER BY kategori_barang.nama_kategori ASC";
$stmt_daftar = mysqli_prepare($koneksi, $sql_daftar);
mysqli_stmt_bind_param($stmt_daftar, "ss", $q, $pola);
mysqli_stmt_execute($stmt_daftar);
$res_daftar = mysqli_stmt_get_result($stmt_daftar);

$daftar_kategori = [];
while ($baris = mysqli_fetch_assoc($res_daftar)) {
    $daftar_kategori[] = $baris;
}
mysqli_stmt_close($stmt_daftar);

$judul_halaman = "Master Kategori Barang";
require_once 'includes/header.php';
?>

<section class="<?php echo $kelas_banner; ?>">
    <div>
        <h2>Data Master &mdash; Kategori Barang</h2>
        <p class="subjudul">Kelola daftar kategori barang agar pengelompokan laporan hilang dan temuan selalu rapi.</p>
    </div>
    <div class="grup-tombol">
        <a href="pelapor.php" class="btn btn-banner-putih btn-kecil btn-pil">Data Pelapor</a>
        <a href="dashboard_admin.php" class="btn btn-banner-putih btn-kecil btn-pil">&larr; Dashboard</a>
    </div>
</section>

<div class="grid-master">
    <section class="kartu kartu-sticky mb-0">
        <div class="kartu-header">
            <h3 class="kartu-judul"><?php echo $mode_edit ? 'Edit Kategori #' . (int) $id_edit : 'Tambah Kategori Baru'; ?></h3>
        </div>
        <div class="kartu-body">
            <?php if ($error !== ''): ?>
                <div class="alert alert-gagal">
                    <div><strong>Validasi Gagal:</strong> <?php echo aman($error); ?></div>
                </div>
            <?php endif; ?>

            <form method="POST" action="kategori.php<?php echo $mode_edit ? '?edit=' . (int) $id_edit : ''; ?>" novalidate onsubmit="return validasiForm(this)">
                <input type="hidden" name="aksi" value="<?php echo $mode_edit ? 'edit' : 'tambah'; ?>">
                <?php if ($mode_edit): ?>
                    <input type="hidden" name="id_kategori" value="<?php echo (int) $id_edit; ?>">
                <?php endif; ?>

                <div class="form-grup">
                    <label for="nama_kategori" class="form-label">Nama Kategori Barang <span class="wajib">*</span></label>
                    <input
                        type="text"
                        id="nama_kategori"
                        name="nama_kategori"
                        class="form-input"
                        maxlength="50"
                        placeholder="Contoh: Elektronik, Dompet & Kartu, Kunci"
                        value="<?php echo aman($nama_kategori); ?>"
                        required
                    >
                    <div class="teks-kecil teks-redup mt-2">Nama kategori otomatis tampil di form Tambah Laporan dan Filter Katalog.</div>
                </div>

                <div class="grup-tombol mt-2">
                    <button type="submit" class="btn btn-utama"><?php echo $mode_edit ? 'Perbarui Kategori' : '+ Simpan Kategori'; ?></button>
                    <?php if ($mode_edit): ?>
                        <a href="kategori.php" class="btn btn-sekunder">Batal</a>
                    <?php endif; ?>
                </div>
            </form>
        </div>
    </section>

    <section class="kartu mb-0">
        <div class="kartu-header">
            <div class="grup-tombol">
                <h3 class="kartu-judul">Daftar Kategori Barang</h3>
                <span class="badge badge-aktif angka-tabular"><?php echo count($daftar_kategori); ?> Kategori</span>
            </div>

            <form method="GET" action="kategori.php" class="baris-cari-kecil">
                <input
                    type="text"
                    name="q"
                    class="form-input"
                    style="width: 200px; padding: 7px 12px;"
                    placeholder="Cari kategori..."
                    value="<?php echo aman($q); ?>"
                >
                <button type="submit" class="btn btn-sekunder btn-kecil btn-pil">Cari</button>
                <?php if ($q !== ''): ?>
                    <a href="kategori.php" class="btn btn-bahaya btn-kecil btn-pil">Reset</a>
                <?php endif; ?>
            </form>
        </div>

        <?php if (count($daftar_kategori) === 0): ?>
            <div class="kotak-kosong">
                <div class="ikon-kosong">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <circle cx="11" cy="11" r="8"></circle>
                        <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                    </svg>
                </div>
                <h3>Data tidak ditemukan</h3>
                <p class="teks-redup teks-kecil mb-0">Belum ada kategori barang yang sesuai dengan kata kunci tersebut.</p>
            </div>
        <?php else: ?>
            <div class="tabel-responsif">
                <table class="tabel-data">
                    <thead>
                        <tr>
                            <th>No</th>
                            <th>Nama Kategori</th>
                            <th>Digunakan</th>
                            <th class="teks-kanan">Aksi</th>
                        </tr>
                    </thead>
                    <tbody>
                        <?php foreach ($daftar_kategori as $idx => $kat): ?>
                            <?php $jml = (int) $kat['jumlah_laporan']; ?>
                            <tr>
                                <td class="teks-redup angka-tabular"><?php echo $idx + 1; ?></td>
                                <td class="teks-tebal"><?php echo aman($kat['nama_kategori']); ?></td>
                                <td class="angka-tabular">
                                    <?php if ($jml > 0): ?>
                                        <a href="laporan.php?id_kategori=<?php echo (int) $kat['id_kategori']; ?>" class="badge badge-aktif">
                                            <?php echo $jml; ?> Laporan
                                        </a>
                                    <?php else: ?>
                                        <span class="badge badge-ditutup">0 Laporan</span>
                                    <?php endif; ?>
                                </td>
                                <td class="teks-kanan tanpa-putus">
                                    <a href="kategori.php?edit=<?php echo (int) $kat['id_kategori']; ?>" class="btn btn-edit btn-kecil btn-pil">Edit</a>
                                    <form
                                        method="POST"
                                        action="kategori.php"
                                        class="form-inline"
                                        onsubmit="return konfirmasiHapusForm(this, <?php echo aman(json_encode('Yakin ingin menghapus kategori ' . $kat['nama_kategori'] . '?')); ?>)"
                                    >
                                        <input type="hidden" name="aksi" value="hapus">
                                        <input type="hidden" name="id" value="<?php echo (int) $kat['id_kategori']; ?>">
                                        <button type="submit" class="btn btn-bahaya btn-kecil btn-pil">Hapus</button>
                                    </form>
                                </td>
                            </tr>
                        <?php endforeach; ?>
                    </tbody>
                </table>
            </div>
        <?php endif; ?>
    </section>
</div>

<?php require_once 'includes/footer.php'; ?>
