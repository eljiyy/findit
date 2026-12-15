# Panduan Instalasi, Pembagian Tugas & Demo Dosen (PRO-13)
## FindIt Kampus — Aplikasi Temuan Barang Hilang di Lingkungan Kampus

Proyek PBL Semester 1 — Program Studi **D3 Teknik Informatika Politeknik Negeri Batam**  
Teknologi: **Native PHP (Prosedural) + MySQLi + HTML5 + CSS3 Murni (`assets/css/style.css`) + Vanilla JavaScript (`assets/js/script.js`) — Tanpa Framework Eksternal**

---

## 1. Cara Import Database (`database.sql`) di XAMPP

1. Buka **XAMPP Control Panel**, lalu klik tombol **Start** pada modul **Apache** dan **MySQL** hingga berwarna hijau.
2. Buka browser dan akses **`http://localhost/phpmyadmin`**.
3. Anda boleh langsung klik menu **Import** di bagian atas (karena di dalam `database.sql` sudah terdapat perintah otomatis `CREATE DATABASE IF NOT EXISTS db_findit;` dan `USE db_findit;`).
4. Klik **Choose File / Pilih File**, lalu pilih file **`C:\xampp\htdocs\findit\database.sql`**.
5. Scroll ke paling bawah dan klik tombol **Import / Go**.
6. Pastikan 4 tabel berhasil terbentuk:
   - `users` (3 akun demo)
   - `kategori_barang` (6 kategori)
   - `pelapor` (7 data pelapor kampus)
   - `laporan_barang` (20 data uji realistis lingkungan kampus Polibatam)
7. Buka aplikasi di browser melalui alamat: **`http://localhost/findit/`**

### Akun Demo Siap Pakai
| Peran / Hak Akses | Username | Password | Keterangan |
| :--- | :--- | :--- | :--- |
| **Petugas / Admin** | `admin` | `admin123` | Akses penuh: Data Master, Verifikasi/Ubah Status semua laporan, Hapus laporan, Rekap |
| **Pelapor / Mahasiswa** | `mahasiswa` | `mhs123` | NIM `3312601057` (Yusuf Fauzi) — Tambah laporan, lihat detail, Edit/Hapus hanya laporan milik sendiri |

---

## 2. Pembagian File Tim Berdasarkan Dokumen Resmi PRO-13

Sesuai dokumen proyek Semester 1 (Kode Proyek **PRO-13**), pembagian penjelasan kode saat tanya-jawab dosen adalah sebagai berikut:

### Mahasiswa 1 — Modul Kategori & Laporan Barang
Bertanggung jawab menjelaskan alur pencatatan barang, relasi kategori, pencarian multi-filter, dan rekap tipe/rincian:
- `database.sql` & `koneksi.php` — Struktur tabel `kategori_barang` & `laporan_barang`, relasi Foreign Key (`id_kategori`), serta koneksi `mysqli_connect`.
- `kategori.php` — CRUD Master Kategori Barang (`INSERT`, `SELECT`, `UPDATE`, `DELETE`) beserta **proteksi relasi** (`SELECT COUNT(*)` menolak hapus jika kategori masih dipakai laporan).
- `tambah_laporan.php` & `edit_laporan.php` — Form input laporan, validasi field wajib tidak boleh kosong, dan penyimpanan ke `laporan_barang`.
- `laporan.php` — Pencarian kata kunci (`WHERE nama_barang LIKE ...`), filter kategori/lokasi/tipe/status, serta pesan **`"Data tidak ditemukan"`** saat hasil pencarian kosong.
- `rekap.php` (Tabel 1 & Tabel 3) — Query `SELECT tipe, COUNT(*) ... GROUP BY tipe` untuk perbandingan Hilang vs Ditemukan.

### Mahasiswa 2 — Modul Pelapor, Hak Akses, Status & Rekap Penyelesaian
Bertanggung jawab menjelaskan autentikasi aktor, data pelapor, alur perubahan 4 status kasus, WhatsApp pelapor, dan rekap penyelesaian:
- `login.php`, `register.php`, & `logout.php` — Login dengan password tersembunyi (`type="password"`), penyimpanan `$_SESSION['role']` (`admin` vs `mahasiswa`), dan registrasi pelapor baru.
- `includes/header.php`, `includes/footer.php`, `assets/css/style.css`, & `assets/js/script.js` — Layout HTML5 & CSS3 murni yang konsisten, menu langsung (tanpa framework/dropdown rumit), fungsi JS `konfirmasiHapus`, validasi form `validasiForm`, serta notifikasi otomatis (`$_SESSION['sukses']` / `$_SESSION['gagal']`).
- `pelapor.php` — CRUD Master Data Pelapor, pencarian Nama/NIM, dan **proteksi relasi** menolak penghapusan pelapor yang masih memiliki laporan.
- `detail_laporan.php` — Tampilan detail atribut barang, format nomor `08xx` menjadi `628xx` untuk tombol **Hubungi via WhatsApp**, serta dropdown **Ubah Status Cepat** (`Aktif`, `Cocok/Ditemukan`, `Dikembalikan`, `Ditutup`).
- `index.php` & `rekap.php` (Tabel 2) — Kartu ringkasan dashboard (`COUNT(*)`) dan rekap status penyelesaian per periode tanggal & lokasi.

---

## 3. Skenario Demo 5 Menit di Depan Dosen (Sesuai 11 Poin Checklist Penilaian)

Ikuti urutan langkah ini agar seluruh **11 komponen penilaian dosen** tercentang rapi dalam satu alur:

1. **Menit 1 — Login Mahasiswa & Dashboard (Checklist #1 & #10: Navigasi & Konsistensi UI/UX)**
   - Buka `http://localhost/findit/login.php`, tunjukkan input password tersembunyi (`type="password"`).
   - Login sebagai **Mahasiswa** (`mahasiswa` / `mhs123`).
   - Di **Beranda (`index.php`)**, tunjukkan 4 kartu ringkasan yang dihitung otomatis dari MySQL dan 8 laporan terbaru. Perlihatkan bahwa menu *Master Kategori* dan *Master Pelapor* tidak muncul untuk mahasiswa.

2. **Menit 2 — Validasi Input & Tambah Laporan Baru (Checklist #6 & #8: Proses Utama & Validasi)**
   - Buka menu **Tambah Laporan (`tambah_laporan.php`)**.
   - Coba kosongkan nama barang/kontak atau jelaskan blok `if ($nama_barang === '' ...)` di PHP yang menolak data kosong.
   - Isi 1 data baru realistis (misal: *Tipe: Hilang*, *Nama: Mouse Logitech Biru*, *Kategori: Elektronik*, *Lokasi: Lab Komputer*, *Kontak: 081277665544*), klik **Simpan Laporan**, dan tunjukkan **alert hijau Berhasil**.
   - Di `laporan.php`, tunjukkan bahwa mahasiswa **hanya melihat tombol Edit/Hapus pada laporan miliknya sendiri** (NIM `3312601057`), bukan milik mahasiswa lain.

3. **Menit 3 — Pencarian, Filter & Detail WhatsApp (Checklist #3 & #7: Detail & Pencarian/Filter)**
   - Di **Daftar Laporan (`laporan.php`)**, filter berdasarkan *Kategori: Elektronik* dan *Lokasi: Lab Komputer* -> data yang baru diinput muncul.
   - Ketik kata kunci acak seperti `zzzzzz` lalu klik **Filter** -> tunjukkan sistem menampilkan pesan **`"Data tidak ditemukan"`**. Klik **Reset**.
   - Klik tombol **Detail** pada salah satu laporan -> tunjukkan rincian lengkap dan tombol hijau **Hubungi Pelapor via WhatsApp** (`https://wa.me/628...`).

4. **Menit 4 — Login Admin, CRUD Data Master & Proteksi Hapus (Checklist #2, #4, #5: Master, Edit, Hapus + Konfirmasi)**
   - Klik **Keluar**, lalu login sebagai **Petugas / Admin** (`admin` / `admin123`).
   - Buka menu **Master Kategori (`kategori.php`)**:
     - Tambah kategori baru `"Perlengkapan Lab"` -> muncul notifikasi berhasil.
     - Klik **Edit** menjadi `"Alat Praktikum Lab"` -> berhasil diubah.
     - Klik **Hapus** pada `"Alat Praktikum Lab"` -> muncul dialog konfirmasi **`"Yakin ingin menghapus data ini?"`** -> berhasil terhapus karena belum dipakai.
     - Coba klik **Hapus** pada kategori `"Elektronik"` (yang sudah dipakai laporan) -> tunjukkan sistem **menolak penghapusan** dengan alert merah: *"Data tidak dapat dihapus karena masih digunakan pada laporan barang."*

5. **Menit 5 — Verifikasi Status Kasus & Rekap Pelaporan (Checklist #9 & #11: Rekap Total & End-to-End)**
   - Buka **Detail** laporan *Mouse Logitech Biru* tadi, lalu pada panel kanan **Ubah Status Laporan (Petugas)** ubah status dari `Aktif` menjadi `Dikembalikan` -> klik **Simpan Status**.
   - Buka menu **Rekap Laporan (`rekap.php`)**:
     - Pilih rentang tanggal (`Dari Tanggal` s.d. `Sampai Tanggal`) atau `Lokasi: Lab Komputer`, klik **Tampilkan**.
     - Tunjukkan **Tabel 1 (Hilang vs Ditemukan + Total Keseluruhan)**, **Tabel 2 (Rekap 4 Status Penyelesaian + Total)** yang angkanya bertambah pada status `Dikembalikan`, dan **Tabel 3 (Daftar Rincian)**.
