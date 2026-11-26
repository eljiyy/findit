# FindIt Polibatam

> Portal Lost & Found Kampus — PBL PRO-13

Sistem pelaporan dan pelacakan barang hilang/ditemukan di lingkungan Politeknik Negeri Batam. Dibangun dengan **HTML5 / CSS3 / Vanilla JavaScript** (frontend) dan **Node.js + Express + MySQL** (backend).

---

## Struktur Folder

```
findit/
├── frontend/                   # Antarmuka pengguna (tanpa framework)
│   ├── index.html              # Entry point HTML5
│   ├── assets/
│   │   ├── css/
│   │   │   ├── tokens.css      # Design tokens (warna, font, spacing)
│   │   │   └── styles.css      # Seluruh stylesheet
│   │   ├── js/
│   │   │   ├── api.js          # Fetch client + JWT Bearer
│   │   │   ├── state.js        # Reactive store & URL router
│   │   │   ├── icons.js        # Inline SVG helper
│   │   │   ├── ui.js           # Komponen UI inti
│   │   │   ├── main.js         # Bootstrap aplikasi
│   │   │   ├── printDocs.js    # Generator cetak PDF
│   │   │   └── views/          # View modules (navbar, feed, drawer, dll.)
│   │   └── images/             # Gambar statis & ikon clay
│   │       └── clay/           # Ilustrasi empty state
│
├── backend/                    # API server
│   ├── server.js               # Express entry point
│   ├── config/
│   │   └── db.js               # MySQL connection pool
│   ├── controllers/
│   │   ├── authController.js   # Login, register, profil
│   │   ├── itemController.js   # CRUD laporan barang
│   │   ├── claimController.js  # Klaim & verifikasi
│   │   └── masterController.js # Kategori, pelapor, rekap, reset
│   ├── middlewares/
│   │   ├── authMiddleware.js   # JWT guard & RBAC
│   │   └── uploadMiddleware.js # Multer file upload
│   ├── database/
│   │   └── findit_polibatam.sql # Skema + data seed
│   ├── uploads/                # File upload pengguna
│   │   └── .gitkeep
│   ├── package.json
│   ├── .env.example
│   └── .gitignore
│
├── .gitignore
└── README.md                   # ← Anda di sini
```

---

## Tabel Database

| Tabel | Keterangan |
|---|---|
| `accounts` | Akun pengguna (mahasiswa & admin/keamanan) dengan password bcrypt |
| `kategori_barang` | Master kategori (Elektronik, Kunci, Dompet, dll.) |
| `pelapor` | Data pelapor yang terkait akun |
| `laporan_barang` | Laporan barang hilang/ditemukan beserta foto & lokasi |
| `klaim_barang` | Pengajuan klaim dengan jawaban verifikasi & skor kecocokan |

Relasi: `laporan_barang` → `kategori_barang` (FK), `laporan_barang` → `pelapor` (FK), `klaim_barang` → `laporan_barang` (FK).

---

## Panduan Setup

### Prasyarat

- **XAMPP** (MySQL/MariaDB aktif)
- **Node.js** ≥ 18

### 1. Import Database

1. Buka **phpMyAdmin** di `http://localhost/phpmyadmin`
2. Klik **Import** → pilih file `backend/database/findit_polibatam.sql`
3. Klik **Go** — database `findit_polibatam` beserta 5 tabel dan data demo akan terbuat otomatis

### 2. Konfigurasi Environment

```bash
cd backend
cp .env.example .env
```

Edit `.env` sesuai konfigurasi lokal (default sudah sesuai XAMPP):

```env
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=
DB_NAME=findit_polibatam
PORT=5000
JWT_SECRET=findit-secret-key-2024
```

### 3. Install Dependensi & Jalankan

```bash
cd backend
npm install
npm start
```

Server berjalan di **http://localhost:5000**

---

## Akun Demo

| Peran | Username | Password |
|---|---|---|
| Mahasiswa | `33126057` | `mhs123` |
| Mahasiswa | `3312501011` | `mhs123` |
| Admin / Keamanan | `security@polibatam.ac.id` | `admin123` |

---

## Fitur Utama

- 🔍 **Discovery Feed** — Pencarian & filter barang hilang/ditemukan secara real-time
- 📝 **Lapor Barang** — Form pelaporan dengan upload foto drag-and-drop
- 📋 **Klaim & Verifikasi** — Mahasiswa mengajukan klaim, admin memverifikasi bukti
- 🛡️ **Pos Keamanan** — Dashboard admin dengan 6 workspace (antrean, log, arsip, statistik, CRUD)
- 📊 **Rekap Bulanan** — Laporan statistik dengan filter rentang tanggal
- 🖨️ **Cetak Dokumen** — Bukti klaim, berita acara serah terima, dan rekap dalam format cetak
- 📱 **WhatsApp Handoff** — Kontak langsung pelapor via WhatsApp
- 🔐 **Autentikasi JWT** — Login dual-role (mahasiswa via NIM, admin via email/NIP)

---

## Lisensi

Proyek akademik PBL PRO-13 — Politeknik Negeri Batam.
# findit
