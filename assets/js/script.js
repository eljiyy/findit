let tautanKonfirmasiAktif = null;
let elemenFokusSebelumnya = null;

function toggleMenu() {
    const menu = document.getElementById("menuUtama");
    if (menu) {
        menu.classList.toggle("terbuka");
    }
}

function toggleNotifikasi(event) {
    if (event) {
        event.stopPropagation();
    }
    tutupDropdownMaster();
    const panel = document.getElementById("panelNotifikasi");
    if (panel) {
        panel.classList.toggle("terbuka");
    }
}

function toggleDropdownMaster(event) {
    if (event) {
        event.stopPropagation();
    }
    tutupPanelNotifikasi();
    const menu = document.getElementById("dropdownMaster");
    if (menu) {
        menu.classList.toggle("terbuka");
    }
}

function tutupDropdownMaster() {
    const menu = document.getElementById("dropdownMaster");
    if (menu) {
        menu.classList.remove("terbuka");
    }
}

function tutupPanelNotifikasi() {
    const panel = document.getElementById("panelNotifikasi");
    if (panel) {
        panel.classList.remove("terbuka");
    }
}

function tandaiSemuaNotif(event, tombol) {
    if (event) {
        event.preventDefault();
    }
    fetch("baca_notifikasi.php?semua=1&ajax=1")
        .then((res) => res.json())
        .then((data) => {
            if (!data || (!data.ok && !data.sukses)) {
                return;
            }
            const badge = document.getElementById("notifBadge");
            if (badge) {
                badge.remove();
            }
            document.querySelectorAll(".notif-item.belum-dibaca").forEach((item) => {
                item.classList.remove("belum-dibaca");
            });
            document.querySelectorAll(".notif-titik").forEach((titik) => {
                titik.remove();
            });
            if (tombol) {
                tombol.style.display = "none";
            }
        })
        .catch(() => {});
}

function toggleFilterLanjutan() {
    const panel = document.getElementById("panelFilterLanjutan");
    if (panel) {
        panel.classList.toggle("terbuka");
    }
}

function ubahTampilanLaporan(mode, simpanPreferensi = true) {
    const boxTabel = document.getElementById("tampilanTabel");
    const boxKartu = document.getElementById("tampilanKartu");
    const btnTabel = document.getElementById("btnModeTabel");
    const btnKartu = document.getElementById("btnModeKartu");

    if (!boxTabel || !boxKartu) {
        return;
    }

    if (mode === "tabel") {
        boxTabel.style.display = "block";
        boxKartu.style.display = "none";
        if (btnTabel) btnTabel.classList.add("aktif");
        if (btnKartu) btnKartu.classList.remove("aktif");
    } else {
        boxTabel.style.display = "none";
        boxKartu.style.display = "block";
        if (btnKartu) btnKartu.classList.add("aktif");
        if (btnTabel) btnTabel.classList.remove("aktif");
    }

    if (simpanPreferensi) {
        try {
            localStorage.setItem("findit_mode_tampilan", mode);
        } catch (err) {}
    }
}

function konfirmasiHapus(elemen, pesan) {
    const modal = document.getElementById("modalKonfirmasi");
    const teksPesan = document.getElementById("modalPesanKonfirmasi");

    if (!modal || !teksPesan) {
        return window.confirm(pesan || "Yakin ingin melanjutkan tindakan ini?");
    }

    tautanKonfirmasiAktif = elemen.getAttribute("href");
    elemenFokusSebelumnya = elemen;
    teksPesan.textContent = pesan || "Tindakan ini tidak dapat dibatalkan.";
    modal.classList.add("terbuka");

    const tombolYa = document.getElementById("modalTombolYa");
    if (tombolYa) {
        const teksAksi = String(pesan || "").toLowerCase().includes("keluar") ? "Ya, Keluar" : "Ya, Hapus";
        tombolYa.textContent = teksAksi;
    }
    return false;
}

function tutupModalKonfirmasi() {
    const modal = document.getElementById("modalKonfirmasi");
    if (modal) {
        modal.classList.remove("terbuka");
    }
    tautanKonfirmasiAktif = null;
    if (elemenFokusSebelumnya) {
        elemenFokusSebelumnya.focus();
        elemenFokusSebelumnya = null;
    }
}

function lanjutkanKonfirmasi() {
    if (tautanKonfirmasiAktif) {
        window.location.href = tautanKonfirmasiAktif;
    }
}

function validasiForm(form) {
    if (!form) {
        return true;
    }
    let adaKosong = false;
    form.querySelectorAll("[required]").forEach((kolom) => {
        if (String(kolom.value || "").trim() === "") {
            kolom.classList.add("input-error");
            adaKosong = true;
        } else {
            kolom.classList.remove("input-error");
        }
    });
    if (adaKosong) {
        window.alert("Mohon lengkapi semua kolom yang wajib diisi (*).");
        return false;
    }
    return true;
}

function pratinjauFoto(input, idWadah) {
    const wadah = document.getElementById(idWadah);
    if (!wadah) {
        return;
    }

    const file = input.files && input.files[0];
    if (!file) {
        wadah.innerHTML = "";
        wadah.style.display = "none";
        return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
        wadah.innerHTML = "";

        const img = document.createElement("img");
        img.src = e.target.result;
        img.alt = "Pratinjau Foto";

        const info = document.createElement("span");
        info.className = "teks-kecil teks-redup";
        info.textContent = file.name + " (" + Math.round(file.size / 1024) + " KB)";

        wadah.appendChild(img);
        wadah.appendChild(info);
        wadah.style.display = "flex";
    };
    reader.readAsDataURL(file);
}

function pratinjauAvatar(input, idWadah) {
    const wadah = document.getElementById(idWadah);
    if (!wadah || !input.files || !input.files[0]) {
        return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
        wadah.innerHTML = "";
        const img = document.createElement("img");
        img.src = e.target.result;
        img.alt = "Pratinjau Avatar";
        wadah.appendChild(img);
    };
    reader.readAsDataURL(input.files[0]);
}

function bukaLightbox(src, caption) {
    const modal = document.getElementById("modalLightbox");
    const img = document.getElementById("lightboxGambar");
    const ket = document.getElementById("lightboxKeterangan");
    if (!modal || !img) {
        window.open(src, "_blank");
        return;
    }
    img.src = src;
    img.alt = caption || "Foto Barang";
    if (ket) {
        ket.textContent = caption || "";
    }
    modal.classList.add("terbuka");
}

function tutupLightbox() {
    const modal = document.getElementById("modalLightbox");
    const img = document.getElementById("lightboxGambar");
    if (modal) {
        modal.classList.remove("terbuka");
    }
    if (img) {
        img.src = "";
    }
}

function togglePassword(idInput, tombol) {
    const input = document.getElementById(idInput);
    if (!input) {
        return;
    }

    const ikonEye =
        '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">' +
        '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>' +
        '<circle cx="12" cy="12" r="3"></circle>' +
        "</svg>";
    const ikonEyeOff =
        '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">' +
        '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>' +
        '<line x1="1" y1="1" x2="23" y2="23"></line>' +
        "</svg>";

    if (input.type === "password") {
        input.type = "text";
        tombol.innerHTML = ikonEyeOff;
    } else {
        input.type = "password";
        tombol.innerHTML = ikonEye;
    }
}

function salinInfoLaporan(tombol) {
    const teks = tombol ? (tombol.getAttribute("data-info") || "") : "";
    if (!teks || !navigator.clipboard) {
        return;
    }
    navigator.clipboard.writeText(teks).then(() => {
        const isiLama = tombol.innerHTML;
        tombol.textContent = "Info Tersalin";
        setTimeout(() => {
            tombol.innerHTML = isiLama;
        }, 1800);
    });
}

function tutupAlert(tombol) {
    const alertBox = tombol.closest(".alert");
    if (alertBox) {
        alertBox.classList.add("menghilang");
        setTimeout(() => {
            alertBox.remove();
        }, 280);
    }
}

function pilihTabLogin(tab) {
    const inputTab = document.getElementById("tab_login");
    const btnMhs = document.getElementById("tabBtnMahasiswa");
    const btnAdm = document.getElementById("tabBtnAdmin");
    const grupNim = document.getElementById("grupNim");
    const grupKode = document.getElementById("grupKodeAdmin");
    const inputNim = document.getElementById("nim");
    const inputKode = document.getElementById("kode_admin");
    const btnSubmit = document.getElementById("btnSubmitLogin");

    if (!inputTab) {
        return;
    }

    const modeAdmin = tab === "admin";
    inputTab.value = modeAdmin ? "admin" : "mahasiswa";

    if (btnMhs) btnMhs.classList.toggle("aktif", !modeAdmin);
    if (btnAdm) btnAdm.classList.toggle("aktif", modeAdmin);

    if (grupNim) grupNim.style.display = modeAdmin ? "none" : "block";
    if (grupKode) grupKode.style.display = modeAdmin ? "block" : "none";

    if (inputNim) {
        inputNim.disabled = modeAdmin;
        inputNim.required = !modeAdmin;
        inputNim.classList.remove("input-error");
    }
    if (inputKode) {
        inputKode.disabled = !modeAdmin;
        inputKode.required = modeAdmin;
        inputKode.classList.remove("input-error");
    }
    if (btnSubmit) {
        btnSubmit.textContent = modeAdmin ? "Masuk ke Dashboard Admin" : "Masuk sebagai Mahasiswa";
    }
}

function perbaruiLabelRegistrasi() {
    const selectRole = document.getElementById("role");
    const teksLabel = document.getElementById("teksLabelIdentitas");
    const inputId = document.getElementById("nim");

    if (!selectRole || !teksLabel || !inputId) {
        return;
    }

    if (selectRole.value === "admin") {
        teksLabel.textContent = "Kode Admin";
        inputId.placeholder = "Contoh: ADM-001";
    } else {
        teksLabel.textContent = "NIM Mahasiswa";
        inputId.placeholder = "Contoh: 3312601057";
    }
}

function inisialisasiPencarianCepat() {
    document.querySelectorAll(".omni-cari-wrap").forEach((wadah) => {
        const input = wadah.querySelector(".omni-input");
        const tombolHapus = wadah.querySelector(".omni-clear");
        const dropdown = wadah.querySelector(".omni-dropdown");
        if (!input || !dropdown) {
            return;
        }

        let timerDebounce = null;
        let pengendaliFetch = null;

        const aturTombolHapus = () => {
            if (!tombolHapus) {
                return;
            }
            if (input.value.trim().length > 0) {
                tombolHapus.classList.add("tampil");
            } else {
                tombolHapus.classList.remove("tampil");
            }
        };

        const renderSaran = (daftarItem) => {
            dropdown.innerHTML = "";
            if (!daftarItem || daftarItem.length === 0) {
                const divKosong = document.createElement("div");
                divKosong.className = "omni-kosong";
                divKosong.textContent = "Belum ada kecocokan untuk kata kunci ini.";
                dropdown.appendChild(divKosong);
                dropdown.classList.add("terbuka");
                return;
            }

            daftarItem.forEach((item) => {
                const tautan = document.createElement("a");
                tautan.className = "omni-saran-item";
                tautan.href = "detail_laporan.php?id=" + encodeURIComponent(item.id_laporan);

                const kiri = document.createElement("div");
                const judul = document.createElement("div");
                judul.className = "omni-saran-judul";
                judul.textContent = item.nama_barang;

                const meta = document.createElement("div");
                meta.className = "omni-saran-meta";
                meta.textContent = item.nama_kategori + " • " + item.lokasi + " • " + item.status;

                kiri.appendChild(judul);
                kiri.appendChild(meta);

                const badge = document.createElement("span");
                badge.className = item.tipe === "Hilang" ? "badge badge-hilang" : "badge badge-ditemukan";
                badge.textContent = item.tipe;

                tautan.appendChild(kiri);
                tautan.appendChild(badge);
                dropdown.appendChild(tautan);
            });

            dropdown.classList.add("terbuka");
        };

        input.addEventListener("input", () => {
            aturTombolHapus();
            const kataKunci = input.value.trim();
            clearTimeout(timerDebounce);

            if (kataKunci.length < 2) {
                dropdown.classList.remove("terbuka");
                return;
            }

            timerDebounce = setTimeout(() => {
                if (pengendaliFetch) {
                    pengendaliFetch.abort();
                }
                pengendaliFetch = new AbortController();

                fetch("cari_cepat.php?q=" + encodeURIComponent(kataKunci), {
                    signal: pengendaliFetch.signal,
                })
                    .then((res) => (res.ok ? res.json() : []))
                    .then((data) => {
                        if (Array.isArray(data)) {
                            renderSaran(data);
                        }
                    })
                    .catch(() => {});
            }, 220);
        });

        if (tombolHapus) {
            tombolHapus.addEventListener("click", () => {
                input.value = "";
                aturTombolHapus();
                dropdown.classList.remove("terbuka");
                input.focus();
            });
        }

        aturTombolHapus();
    });
}

function perbaruiSalamDanTanggal() {
    const elSalam = document.getElementById("sapaanWaktu");
    if (elSalam) {
        const jam = new Date().getHours();
        let sapaan = "Selamat Malam";
        if (jam >= 4 && jam < 11) {
            sapaan = "Selamat Pagi";
        } else if (jam >= 11 && jam < 15) {
            sapaan = "Selamat Siang";
        } else if (jam >= 15 && jam < 18) {
            sapaan = "Selamat Sore";
        }
        const nama = elSalam.getAttribute("data-nama") || "";
        const prefix = elSalam.getAttribute("data-prefix") || "";
        if (nama !== "") {
            elSalam.textContent = sapaan + ", " + prefix + nama;
        }
    }

    const elTanggal = document.getElementById("tanggalHariIni");
    if (elTanggal) {
        const namaHari = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
        const namaBulan = [
            "Januari", "Februari", "Maret", "April", "Mei", "Juni",
            "Juli", "Agustus", "September", "Oktober", "November", "Desember"
        ];
        const tgl = new Date();
        elTanggal.textContent =
            namaHari[tgl.getDay()] + ", " + tgl.getDate() + " " +
            namaBulan[tgl.getMonth()] + " " + tgl.getFullYear();
    }
}

document.addEventListener("DOMContentLoaded", () => {
    perbaruiSalamDanTanggal();
    inisialisasiPencarianCepat();

    if (document.getElementById("tampilanKartu") && document.getElementById("tampilanTabel")) {
        let modeTersimpan = "kartu";
        try {
            const nilai = localStorage.getItem("findit_mode_tampilan");
            if (nilai === "tabel" || nilai === "kartu") {
                modeTersimpan = nilai;
            }
        } catch (err) {}
        ubahTampilanLaporan(modeTersimpan, false);
    }

    const navbar = document.getElementById("navbarAtas");
    if (navbar) {
        window.addEventListener("scroll", () => {
            navbar.classList.toggle("terskrol", window.scrollY > 12);
        });
    }

    document.querySelectorAll(".alert-flash").forEach((alertEl) => {
        setTimeout(() => {
            alertEl.classList.add("menghilang");
            setTimeout(() => {
                if (alertEl.parentNode) {
                    alertEl.remove();
                }
            }, 300);
        }, 4200);
    });

    document.addEventListener("click", (event) => {
        const panelNotif = document.getElementById("panelNotifikasi");
        if (panelNotif && !event.target.closest("#kotakNotifikasi")) {
            panelNotif.classList.remove("terbuka");
        }

        const dropdownMaster = document.getElementById("dropdownMaster");
        if (dropdownMaster && !event.target.closest(".nav-dropdown")) {
            dropdownMaster.classList.remove("terbuka");
        }

        document.querySelectorAll(".omni-dropdown").forEach((dd) => {
            if (!event.target.closest(".omni-cari-wrap")) {
                dd.classList.remove("terbuka");
            }
        });
    });

    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
            tutupModalKonfirmasi();
            tutupPanelNotifikasi();
            tutupDropdownMaster();
            tutupLightbox();
            document.querySelectorAll(".omni-dropdown").forEach((dd) => {
                dd.classList.remove("terbuka");
            });
        }
    });
});
