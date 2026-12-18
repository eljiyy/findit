<?php
require_once 'koneksi.php';
wajib_admin();

if (isset($_GET['aksi']) && $_GET['aksi'] === 'hapus') {
    $_SESSION['gagal'] = "Tindakan hapus harus dilakukan melalui tombol hapus resmi.";
    header("Location: pelapor.php");
    exit;
}

if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['aksi']) && $_POST['aksi'] === 'hapus') {
    $id_hapus = isset($_POST['id']) ? (int) $_POST['id'] : 0;

    if ($id_hapus <= 0) {
        $_SESSION['gagal'] = "ID pelapor tidak valid.";
    } else {
        $stmt_cek = mysqli_prepare($koneksi, "SELECT nama FROM pelapor WHERE id_pelapor = ? LIMIT 1");
        mysqli_stmt_bind_param($stmt_cek, "i", $id_hapus);
        mysqli_stmt_execute($stmt_cek);
        $data_pel = mysqli_fetch_assoc(mysqli_stmt_get_result($stmt_cek));
        mysqli_stmt_close($stmt_cek);

        if (!$data_pel) {
            $_SESSION['gagal'] = "Data pelapor tidak ditemukan.";
        } else {
            // cegah hapus jika pelapor masih tercatat pada laporan barang
            $stmt_pakai = mysqli_prepare($koneksi, "SELECT COUNT(*) AS total FROM laporan_barang WHERE id_pelapor = ?");
            mysqli_stmt_bind_param($stmt_pakai, "i", $id_hapus);
            mysqli_stmt_execute($stmt_pakai);
            $jml_pakai = (int) (mysqli_fetch_assoc(mysqli_stmt_get_result($stmt_pakai))['total'] ?? 0);
            mysqli_stmt_close($stmt_pakai);

            if ($jml_pakai > 0) {
                $_SESSION['gagal'] = "Data pelapor '" . $data_pel['nama'] . "' tidak dapat dihapus karena masih memiliki {$jml_pakai} riwayat laporan.";
            } else {
                $stmt_hapus = mysqli_prepare($koneksi, "DELETE FROM pelapor WHERE id_pelapor = ?");
                mysqli_stmt_bind_param($stmt_hapus, "i", $id_hapus);
                $hapus = mysqli_stmt_execute($stmt_hapus);
                mysqli_stmt_close($stmt_hapus);

                if ($hapus) {
                    catat_notifikasi(
                        $koneksi,
                        $_SESSION['id_user'],
                        'hapus',
                        "Anda menghapus data pelapor '" . $data_pel['nama'] . "' dari Data Master karena tidak memiliki riwayat laporan aktif.",
                        "pelapor.php",
                        "Data Pelapor Dihapus — " . $data_pel['nama']
                    );
                    $_SESSION['sukses'] = "Data pelapor '" . $data_pel['nama'] . "' berhasil dihapus.";
                } else {
                    $_SESSION['gagal'] = "Gagal menghapus data pelapor.";
                }
            }
        }
    }

    header("Location: pelapor.php");
    exit;
}

$error     = "";
$mode_edit = false;
$id_edit   = 0;
$nama      = "";
$nim       = "";
$kontak    = "";

if (isset($_GET['edit'])) {
    $id_edit = (int) $_GET['edit'];
    if ($id_edit > 0) {
        $stmt_get = mysqli_prepare($koneksi, "SELECT id_pelapor, nama, nim, kontak FROM pelapor WHERE id_pelapor = ? LIMIT 1");
        mysqli_stmt_bind_param($stmt_get, "i", $id_edit);
        mysqli_stmt_execute($stmt_get);
        $row_edit = mysqli_fetch_assoc(mysqli_stmt_get_result($stmt_get));
        mysqli_stmt_close($stmt_get);

        if ($row_edit) {
            $mode_edit = true;
            $nama      = $row_edit['nama'];
            $nim       = $row_edit['nim'];
            $kontak    = $row_edit['kontak'];
        } else {
            $_SESSION['gagal'] = "Data pelapor yang akan diubah tidak ditemukan.";
            header("Location: pelapor.php");
            exit;
        }
    }
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $aksi      = isset($_POST['aksi']) ? $_POST['aksi'] : 'tambah';
    $id_edit   = isset($_POST['id_pelapor']) ? (int) $_POST['id_pelapor'] : 0;
    $nama      = isset($_POST['nama']) ? trim($_POST['nama']) : '';
    $nim       = isset($_POST['nim']) ? trim($_POST['nim']) : '';
    $kontak    = isset($_POST['kontak']) ? trim($_POST['kontak']) : '';
    $mode_edit = ($aksi === 'edit');

    if ($nama === '' || $nim === '' || $kontak === '') {
        $error = "Nama Lengkap, NIM / Identitas, dan No. HP / WhatsApp wajib diisi!";
    } elseif (!validasi_kontak($kontak)) {
        $error = "Kontak tidak valid! Gunakan nomor HP berawalan 08... atau +62... (10-15 digit) atau alamat email yang benar.";
    } elseif ($mode_edit && $id_edit <= 0) {
        $error = "ID pelapor tidak valid.";
    } else {
        $id_kecuali = $mode_edit ? $id_edit : 0;
        $stmt_dup   = mysqli_prepare($koneksi, "SELECT id_pelapor FROM pelapor WHERE nim = ? AND (? = 0 OR id_pelapor <> ?) LIMIT 1");
        mysqli_stmt_bind_param($stmt_dup, "sii", $nim, $id_kecuali, $id_kecuali);
        mysqli_stmt_execute($stmt_dup);
        $ada_dup = mysqli_num_rows(mysqli_stmt_get_result($stmt_dup)) > 0;
        mysqli_stmt_close($stmt_dup);

        if ($ada_dup) {
            $error = "NIM atau Kode Identitas '$nim' sudah terdaftar pada data pelapor!";
        } elseif ($mode_edit) {
            $stmt_upd = mysqli_prepare($koneksi, "UPDATE pelapor SET nama = ?, nim = ?, kontak = ? WHERE id_pelapor = ?");
            mysqli_stmt_bind_param($stmt_upd, "sssi", $nama, $nim, $kontak, $id_edit);
            $ok = mysqli_stmt_execute($stmt_upd);
            mysqli_stmt_close($stmt_upd);

            if ($ok) {
                catat_notifikasi(
                    $koneksi,
                    $_SESSION['id_user'],
                    'edit',
                    "Anda memperbarui biodata pelapor '{$nama}' ({$nim}) dengan kontak '{$kontak}' pada Data Master Pelapor.",
                    "pelapor.php",
                    "Data Pelapor Diperbarui — {$nama}"
                );
                $_SESSION['sukses'] = "Data pelapor '$nama' berhasil diperbarui!";
                header("Location: pelapor.php");
                exit;
            } else {
                $error = "Gagal memperbarui data pelapor ke database.";
            }
        } else {
            $stmt_ins = mysqli_prepare($koneksi, "INSERT INTO pelapor (nama, nim, kontak) VALUES (?, ?, ?)");
            mysqli_stmt_bind_param($stmt_ins, "sss", $nama, $nim, $kontak);
            $ok = mysqli_stmt_execute($stmt_ins);
            mysqli_stmt_close($stmt_ins);

            if ($ok) {
                catat_notifikasi(
                    $koneksi,
                    $_SESSION['id_user'],
                    'tambah',
                    "Anda menambahkan data pelapor baru '{$nama}' ({$nim}) dengan kontak '{$kontak}' ke Data Master.",
                    "pelapor.php",
                    "Data Pelapor Ditambahkan — {$nama}"
                );
                $_SESSION['sukses'] = "Data pelapor '$nama' berhasil ditambahkan!";
                header("Location: pelapor.php");
                exit;
            } else {
                $error = "Gagal menyimpan data pelapor ke database.";
            }
        }
    }
}

$q    = isset($_GET['q']) ? trim($_GET['q']) : '';
$pola = '%' . $q . '%';

$sql_daftar = "SELECT pelapor.id_pelapor, pelapor.nama, pelapor.nim, pelapor.kontak,
                      COUNT(laporan_barang.id_laporan) AS jumlah_laporan
               FROM pelapor
               LEFT JOIN laporan_barang ON pelapor.id_pelapor = laporan_barang.id_pelapor
               WHERE (? = '' OR pelapor.nama LIKE ? OR pelapor.nim LIKE ? OR pelapor.kontak LIKE ?)
               GROUP BY pelapor.id_pelapor, pelapor.nama, pelapor.nim, pelapor.kontak
               ORDER BY pelapor.nama ASC";
$stmt_daftar = mysqli_prepare($koneksi, $sql_daftar);
mysqli_stmt_bind_param($stmt_daftar, "ssss", $q, $pola, $pola, $pola);
mysqli_stmt_execute($stmt_daftar);
$res_daftar = mysqli_stmt_get_result($stmt_daftar);

$daftar_pelapor = [];
while ($baris = mysqli_fetch_assoc($res_daftar)) {
    $daftar_pelapor[] = $baris;
}
mysqli_stmt_close($stmt_daftar);

$judul_halaman = "Data Master Pelapor";
require_once 'includes/header.php';
?>

<section class="<?php echo $kelas_banner; ?>">
    <div>
        <h2>Data Master &mdash; Data Pelapor</h2>
        <p class="subjudul">Kelola identitas mahasiswa dan kontak pelapor barang di lingkungan Politeknik Negeri Batam.</p>
    </div>
    <div class="grup-tombol">
        <a href="kategori.php" class="btn btn-banner-putih btn-kecil btn-pil">Master Kategori</a>
        <a href="dashboard_admin.php" class="btn btn-banner-putih btn-kecil btn-pil">&larr; Dashboard</a>
    </div>
</section>

<div class="grid-master">
    <section class="kartu kartu-sticky mb-0">
        <div class="kartu-header">
            <h3 class="kartu-judul"><?php echo $mode_edit ? 'Edit Data Pelapor #' . (int) $id_edit : 'Tambah Pelapor Baru'; ?></h3>
        </div>
        <div class="kartu-body">
            <?php if ($error !== ''): ?>
                <div class="alert alert-gagal">
                    <div><strong>Validasi Gagal:</strong> <?php echo aman($error); ?></div>
                </div>
            <?php endif; ?>

            <form method="POST" action="pelapor.php<?php echo $mode_edit ? '?edit=' . (int) $id_edit : ''; ?>" novalidate onsubmit="return validasiForm(this)">
                <input type="hidden" name="aksi" value="<?php echo $mode_edit ? 'edit' : 'tambah'; ?>">
                <?php if ($mode_edit): ?>
                    <input type="hidden" name="id_pelapor" value="<?php echo (int) $id_edit; ?>">
                <?php endif; ?>

                <div class="form-grup">
                    <label for="nama" class="form-label">Nama Lengkap <span class="wajib">*</span></label>
                    <input
                        type="text"
                        id="nama"
                        name="nama"
                        class="form-input"
                        placeholder="Masukkan nama mahasiswa / pelapor"
                        value="<?php echo aman($nama); ?>"
                        required
                    >
                </div>

                <div class="form-grup">
                    <label for="nim" class="form-label">NIM / Kode Identitas <span class="wajib">*</span></label>
                    <input
                        type="text"
                        id="nim"
                        name="nim"
                        class="form-input"
                        placeholder="Contoh: 3312601057"
                        value="<?php echo aman($nim); ?>"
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
                        value="<?php echo aman($kontak); ?>"
                        required
                    >
                </div>

                <div class="grup-tombol mt-2">
                    <button type="submit" class="btn btn-utama"><?php echo $mode_edit ? 'Perbarui Data Pelapor' : '+ Simpan Pelapor'; ?></button>
                    <?php if ($mode_edit): ?>
                        <a href="pelapor.php" class="btn btn-sekunder">Batal</a>
                    <?php endif; ?>
                </div>
            </form>
        </div>
    </section>

    <section class="kartu mb-0">
        <div class="kartu-header">
            <div class="grup-tombol">
                <h3 class="kartu-judul">Daftar Pelapor Kampus</h3>
                <span class="badge badge-aktif angka-tabular"><?php echo count($daftar_pelapor); ?> Pelapor</span>
            </div>

            <form method="GET" action="pelapor.php" class="baris-cari-kecil">
                <input
                    type="text"
                    name="q"
                    class="form-input"
                    style="width: 210px; padding: 7px 12px;"
                    placeholder="Cari nama, NIM, atau HP..."
                    value="<?php echo aman($q); ?>"
                >
                <button type="submit" class="btn btn-sekunder btn-kecil btn-pil">Cari</button>
                <?php if ($q !== ''): ?>
                    <a href="pelapor.php" class="btn btn-bahaya btn-kecil btn-pil">Reset</a>
                <?php endif; ?>
            </form>
        </div>

        <?php if (count($daftar_pelapor) === 0): ?>
            <div class="kotak-kosong">
                <div class="ikon-kosong">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <circle cx="11" cy="11" r="8"></circle>
                        <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                    </svg>
                </div>
                <h3>Data tidak ditemukan</h3>
                <p class="teks-redup teks-kecil mb-0">Belum ada data pelapor yang sesuai dengan pencarian Anda.</p>
            </div>
        <?php else: ?>
            <div class="tabel-responsif">
                <table class="tabel-data">
                    <thead>
                        <tr>
                            <th>No</th>
                            <th>Nama &amp; NIM</th>
                            <th>No. HP / WhatsApp</th>
                            <th>Riwayat</th>
                            <th class="teks-kanan">Aksi</th>
                        </tr>
                    </thead>
                    <tbody>
                        <?php foreach ($daftar_pelapor as $idx => $pel): ?>
                            <?php
                            $jml = (int) $pel['jumlah_laporan'];
                            $wa  = format_nomor_wa($pel['kontak']);
                            ?>
                            <tr>
                                <td class="teks-redup angka-tabular"><?php echo $idx + 1; ?></td>
                                <td>
                                    <div class="teks-tebal"><?php echo aman($pel['nama']); ?></div>
                                    <div class="teks-kecil teks-redup angka-tabular"><?php echo aman($pel['nim']); ?></div>
                                </td>
                                <td class="angka-tabular">
                                    <?php if ($wa !== ''): ?>
                                        <a href="https://wa.me/<?php echo aman($wa); ?>" target="_blank" rel="noopener">
                                            <?php echo aman($pel['kontak']); ?>
                                        </a>
                                    <?php else: ?>
                                        <?php echo aman($pel['kontak']); ?>
                                    <?php endif; ?>
                                </td>
                                <td class="angka-tabular">
                                    <?php if ($jml > 0): ?>
                                        <a href="laporan.php?q=<?php echo urlencode($pel['nama']); ?>" class="badge badge-aktif">
                                            <?php echo $jml; ?> Laporan
                                        </a>
                                    <?php else: ?>
                                        <span class="badge badge-ditutup">0 Laporan</span>
                                    <?php endif; ?>
                                </td>
                                <td class="teks-kanan tanpa-putus">
                                    <a href="pelapor.php?edit=<?php echo (int) $pel['id_pelapor']; ?>" class="btn btn-edit btn-kecil btn-pil">Edit</a>
                                    <form
                                        method="POST"
                                        action="pelapor.php"
                                        class="form-inline"
                                        onsubmit="return konfirmasiHapusForm(this, <?php echo aman(json_encode('Yakin ingin menghapus pelapor ' . $pel['nama'] . '?')); ?>)"
                                    >
                                        <input type="hidden" name="aksi" value="hapus">
                                        <input type="hidden" name="id" value="<?php echo (int) $pel['id_pelapor']; ?>">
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
