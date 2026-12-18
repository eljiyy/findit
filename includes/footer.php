</main>

<footer class="footer-bawah">
    <div class="container footer-isi">
        <div>
            <strong>FindIt — Politeknik Negeri Batam</strong>
        </div>
        <div>
            FindIt Politeknik Negeri Batam &middot; Dibuat oleh Yusuf Fauzi &amp; Fitra Luqmanul Safa
        </div>
    </div>
</footer>

<div id="modalKonfirmasi" class="modal-overlay" onclick="if (event.target === this) tutupModalKonfirmasi()">
    <div class="modal-kotak">
        <div class="modal-ikon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="12" r="10"></circle>
                <line x1="12" y1="8" x2="12" y2="12"></line>
                <line x1="12" y1="16" x2="12.01" y2="16"></line>
            </svg>
        </div>
        <h3>Konfirmasi Tindakan</h3>
        <p id="modalPesanKonfirmasi">Yakin ingin menghapus data ini?</p>
        <div class="modal-aksi">
            <button type="button" class="btn btn-sekunder" onclick="tutupModalKonfirmasi()">Batal</button>
            <button type="button" id="modalTombolYa" class="btn btn-merah-solid" onclick="lanjutkanKonfirmasi()">Ya, Hapus</button>
        </div>
    </div>
</div>

<div id="modalLightbox" class="lightbox-overlay" onclick="if (event.target === this) tutupLightbox()">
    <div class="lightbox-konten">
        <button type="button" class="lightbox-tutup" onclick="tutupLightbox()" title="Tutup">Tutup &times;</button>
        <img id="lightboxGambar" src="" alt="Pratinjau Foto">
        <div id="lightboxKeterangan" class="lightbox-caption"></div>
    </div>
</div>

<script src="assets/js/script.js?v=24"></script>
</body>
</html>