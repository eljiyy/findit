// ============================================================================
// FILE: assets/js/script.js
// Fungsi: JavaScript Murni (Vanilla JS) sederhana untuk:
//         1. Dialog konfirmasi sebelum hapus data
//         2. Tombol menu responsif pada layar HP
//         3. Validasi input wajib sebelum form dikirim ke PHP
//         4. Menutup pesan notifikasi (alert)
// ============================================================================

// 1. Konfirmasi sebelum menghapus data atau keluar akun
function konfirmasiHapus(pesan) {
    if (!pesan) {
        pesan = "Yakin ingin menghapus data ini?";
    }
    return confirm(pesan);
}

// 2. Buka / tutup menu navigasi pada layar HP
function toggleMenu() {
    var menu = document.getElementById("menuUtama");
    if (menu) {
        menu.classList.toggle("terbuka");
    }
}

// 3. Tutup kotak pesan alert ketika tombol X diklik
function tutupAlert(tombol) {
    var kotak = tombol.parentElement;
    if (kotak) {
        kotak.style.display = "none";
    }
}

// 4. Validasi form sederhana: pastikan kolom wajib (required) tidak kosong
function validasiForm(form) {
    var semuaKolom = form.querySelectorAll("[required]");
    var adaKosong = false;
    var kolomPertama = null;

    for (var i = 0; i < semuaKolom.length; i++) {
        var kolom = semuaKolom[i];
        if (kolom.value.trim() === "") {
            kolom.classList.add("input-error");
            adaKosong = true;
            if (!kolomPertama) {
                kolomPertama = kolom;
            }
        } else {
            kolom.classList.remove("input-error");
        }
    }

    if (adaKosong) {
        alert("Mohon isi semua kolom wajib bertanda bintang (*) terlebih dahulu!");
        if (kolomPertama) {
            kolomPertama.focus();
        }
        return false; // Batalkan pengiriman form
    }

    return true; // Lanjutkan pengiriman form ke server PHP
}

// 5. Sembunyikan pesan notifikasi otomatis setelah 4 detik
window.onload = function () {
    var daftarAlert = document.querySelectorAll(".alert-flash");
    setTimeout(function () {
        for (var i = 0; i < daftarAlert.length; i++) {
            daftarAlert[i].style.display = "none";
        }
    }, 4000);
};
