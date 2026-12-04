// Official Institutional Print-Ready PDF Window Generators for FindIt Polibatam

const STEPS = ['Diajukan', 'Verifikasi Bukti', 'Serah Terima'];

export function escapeHTML(value) {
  return String(value ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])
  );
}

export const escHtml = escapeHTML;

if (typeof window !== 'undefined' && typeof window.escapeHTML !== 'function') {
  window.escapeHTML = escapeHTML;
}

function formatDateID(iso) {
  if (!iso) return '-';
  const raw = String(iso).trim();
  if (!raw || raw.startsWith('0000-00-00')) return '-';
  const match = raw.match(/^(\d{4}-\d{2}-\d{2})/);
  const clean = match ? match[1] : raw.slice(0, 10);
  const d = new Date(`${clean}T00:00:00`);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function formatDateTimeID(val) {
  if (!val) return '-';
  const raw = String(val).trim();
  if (!raw || raw.startsWith('0000-00-00')) return '-';
  const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(raw) ? raw.replace(' ', 'T') : raw;
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

function textOrDash(val) {
  const s = String(val ?? '').trim();
  return s || '-';
}

const STYLE = `
@page{size:A4;margin:18mm 18mm 18mm 18mm}
*{box-sizing:border-box}
body{font-family:Inter,system-ui,-apple-system,sans-serif;color:#1A1A19;margin:0;padding:28px 34px;line-height:1.5;font-size:13px;background:#FFFFFF}
.kop{display:flex;justify-content:space-between;align-items:flex-end;gap:16px;padding-bottom:12px;border-bottom:2px solid #1A1A19;margin-bottom:4px}
.kop-sub-rule{border-top:1px solid #E3E1DC;margin-bottom:20px}
.kop-org{font-family:'JetBrains Mono',ui-monospace,monospace;font-size:10.5px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:#1A1A19;margin:0 0 3px}
.kop-title{font-family:'Plus Jakarta Sans',Inter,sans-serif;font-size:19px;font-weight:800;letter-spacing:-.02em;margin:0;color:#1A1A19}
.kop-addr{font-size:11px;color:#62605C;margin:2px 0 0}
.doc-tag{font-family:'JetBrains Mono',ui-monospace,monospace;font-size:11px;font-weight:600;border:1px solid #1A1A19;padding:4px 9px;border-radius:4px;white-space:nowrap;font-variant-numeric:tabular-nums}
.doc-head{margin-bottom:18px}
.doc-head h1{font-family:'Plus Jakarta Sans',Inter,sans-serif;font-size:21px;font-weight:800;letter-spacing:-.02em;margin:4px 0 2px}
.mono{font-family:'JetBrains Mono',ui-monospace,monospace;font-size:11.5px;color:#62605C;font-variant-numeric:tabular-nums}
.num{font-family:'JetBrains Mono',ui-monospace,monospace;font-variant-numeric:tabular-nums}
h2{font-family:'JetBrains Mono',ui-monospace,monospace;font-size:10.5px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:#1A1A19;margin:20px 0 8px}
table{width:100%;border-collapse:collapse;border:1px solid #E3E1DC}
td,th{border:1px solid #E3E1DC;padding:8px 10px;font-size:12.5px;text-align:left;vertical-align:top}
th{font-family:'JetBrains Mono',ui-monospace,monospace;font-size:10.5px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:#62605C;background:#F9F8F6}
.kv td:first-child{width:32%;color:#62605C;background:#F9F8F6;font-weight:500}
.kpi-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:0;border:1px solid #E3E1DC;margin-bottom:16px}
.kpi-cell{padding:10px 12px;border-right:1px solid #E3E1DC}
.kpi-cell:last-child{border-right:0}
.kpi-label{font-family:'JetBrains Mono',ui-monospace,monospace;font-size:10px;text-transform:uppercase;letter-spacing:.08em;color:#62605C;margin:0 0 4px}
.kpi-val{font-family:'JetBrains Mono',ui-monospace,monospace;font-size:20px;font-weight:700;font-variant-numeric:tabular-nums;color:#1A1A19;margin:0}
ol{margin:0;padding-left:18px;font-size:12.5px}
li{margin-bottom:6px}
.sign-grid{display:grid;grid-template-columns:1fr 1fr;gap:48px;margin-top:40px;page-break-inside:avoid}
.sign-box{text-align:center;font-size:12px}
.sign-role{font-weight:600;color:#1A1A19;margin:0}
.sign-space{height:64px}
.sign-line{border-top:1px solid #1A1A19;padding-top:6px;font-weight:700;color:#1A1A19}
.sign-meta{font-family:'JetBrains Mono',ui-monospace,monospace;font-size:10.5px;color:#62605C;margin-top:2px}
.doc-foot{margin-top:26px;padding-top:10px;border-top:1px solid #E3E1DC;display:flex;justify-content:space-between;font-family:'JetBrains Mono',ui-monospace,monospace;font-size:10.5px;color:#62605C}
@media print{body{padding:0}}
`;

function renderInstitutionalHeader(docCode, docSubtitle) {
  return `
    <header class="kop">
      <div>
        <p class="kop-org">UNIT KEAMANAN KAMPUS · POLITEKNIK NEGERI BATAM</p>
        <p class="kop-title">FindIt Polibatam — Portal Lost &amp; Found</p>
        <p class="kop-addr">Jl. Ahmad Yani, Batam Centre, Kota Batam · ${escHtml(docSubtitle)}</p>
      </div>
      <div class="doc-tag">${escHtml(textOrDash(docCode))}</div>
    </header>
    <div class="kop-sub-rule"></div>
  `;
}

/** Opens a print-ready window; the browser's print dialog saves it as PDF. Returns false if blocked. */
function openPrintWindow(title, body) {
  if (typeof window === 'undefined' || typeof window.open !== 'function') return false;
  const w = window.open('', '_blank', 'width=880,height=980');
  if (!w) return false;
  w.document.write(
    `<!doctype html><html lang="id"><head><meta charset="utf-8"><title>${escHtml(title)}</title><style>${STYLE}</style></head><body>${body}<script>window.onload=function(){window.print()}</script></body></html>`
  );
  w.document.close();
  return true;
}

function answersHtml(claim) {
  const list = Array.isArray(claim?.jawaban) ? claim.jawaban : [];
  if (list.length === 0) {
    return `<tr><td colspan="3" style="color:#62605C;text-align:center;">Tidak ada rincian jawaban verifikasi.</td></tr>`;
  }
  return list
    .map(
      (a, i) =>
        `<tr><td class="num" style="width:36px;text-align:center;">${i + 1}</td><td style="width:42%;color:#62605C;">${escHtml(textOrDash(a?.pertanyaan))}</td><td>${escHtml(textOrDash(a?.jawaban))}</td></tr>`
    )
    .join('');
}

export function buildClaimProofHtml(report = {}, claim = {}, completed = 0) {
  const safeCompleted = Number.isFinite(Number(completed)) ? Number(completed) : 0;
  const stepsRows = STEPS.map(
    (s, i) =>
      `<tr><td class="num" style="width:36px;text-align:center;">${i + 1}</td><td>${s}</td><td class="num">${i < safeCompleted ? 'Selesai' : i === safeCompleted ? 'Berjalan' : 'Menunggu'}</td></tr>`
  ).join('');
  const printedAt = formatDateTimeID(new Date().toISOString());
  const claimCode = textOrDash(claim.kode);
  const reportCode = textOrDash(report.kode_laporan);
  const namaPengaju = textOrDash(claim.nama);
  const nimPengaju = textOrDash(claim.nim);

  return `${renderInstitutionalHeader(claimCode, 'Formulir Tanda Terima Pengajuan Klaim')}
    <div class="doc-head">
      <p class="mono">BUKTI PENGAJUAN KLAIM KEPEMILIKAN BARANG</p>
      <h1>${escHtml(textOrDash(report.nama_barang))}</h1>
      <p class="mono">Laporan #${escHtml(reportCode)} · ${escHtml(textOrDash(report.gedung))} · ${escHtml(textOrDash(report.lokasi))}</p>
    </div>

    <h2>1. Informasi Pengaju &amp; Barang</h2>
    <table class="kv">
      <tr><td>Kode Klaim / Laporan</td><td class="num">${escHtml(claimCode)} / #${escHtml(reportCode)}</td></tr>
      <tr><td>Kategori Barang</td><td>${escHtml(textOrDash(report.kategori_nama || report.kategori))}</td></tr>
      <tr><td>Nama Pengaju</td><td>${escHtml(namaPengaju)}</td></tr>
      <tr><td>NIM</td><td class="num">${escHtml(nimPengaju)}</td></tr>
      <tr><td>Waktu Pengajuan</td><td class="num">${escHtml(formatDateTimeID(claim.diajukan))}</td></tr>
      <tr><td>Lampiran Bukti</td><td>${escHtml(claim.lampiran || 'Tidak ada lampiran')}</td></tr>
    </table>

    <h2>2. Progres Verifikasi</h2>
    <table>
      <thead><tr><th>No</th><th>Tahapan</th><th>Status</th></tr></thead>
      <tbody>${stepsRows}</tbody>
    </table>

    <h2>3. Ringkasan Jawaban Verifikasi</h2>
    <table>
      <thead><tr><th>No</th><th>Pertanyaan</th><th>Jawaban Pengaju</th></tr></thead>
      <tbody>${answersHtml(claim)}</tbody>
    </table>

    <div class="sign-grid">
      <div class="sign-box">
        <p class="sign-role">Petugas Pos Keamanan</p>
        <div class="sign-space"></div>
        <div class="sign-line">Unit Keamanan Kampus</div>
        <div class="sign-meta">Politeknik Negeri Batam</div>
      </div>
      <div class="sign-box">
        <p class="sign-role">Pengaju Klaim / Penerima Barang</p>
        <div class="sign-space"></div>
        <div class="sign-line">${escHtml(namaPengaju)}</div>
        <div class="sign-meta">NIM ${escHtml(nimPengaju)}</div>
      </div>
    </div>

    <footer class="doc-foot">
      <span>Dicetak: ${escHtml(printedAt)}</span>
      <span>Tunjukkan bersama KTM asli saat verifikasi di Pos Keamanan.</span>
    </footer>`;
}

export function printClaimProof(report, claim, completed = 0) {
  const claimCode = textOrDash(claim?.kode);
  return openPrintWindow(`Bukti Klaim ${claimCode}`, buildClaimProofHtml(report, claim, completed));
}

export function buildHandoverHtml(report = {}, claim = {}, petugas = '') {
  const cek = claim?.cek || {};
  const cekRows = [
    ['Identitas KTM Asli', cek.ktm],
    ['Bukti Foto Kepemilikan', cek.foto],
    ['Kecocokan Waktu & Lokasi', cek.waktu],
    ['Konfirmasi Saksi / Petugas', cek.saksi],
  ]
    .map(
      ([k, v]) =>
        `<tr><td>${k}</td><td class="num">${v ? '✓ Terverifikasi' : '— Tidak diperiksa'}</td></tr>`
    )
    .join('');

  const printedAt = formatDateTimeID(new Date().toISOString());
  const handoverAt = claim.diputuskan ? formatDateTimeID(claim.diputuskan) : printedAt;
  const claimCode = textOrDash(claim.kode);
  const reportCode = textOrDash(report.kode_laporan);
  const namaPenerima = textOrDash(claim.nama);
  const nimPenerima = textOrDash(claim.nim);
  const skorLabel = claim.skor !== undefined && claim.skor !== null ? `${claim.skor}%` : '-';
  const catatanHtml = claim.catatan
    ? `<tr><td>Catatan Petugas</td><td>${escHtml(claim.catatan)}</td></tr>`
    : '';

  return `${renderInstitutionalHeader(claimCode, 'Berita Acara Serah Terima Barang')}
    <div class="doc-head">
      <p class="mono">BERITA ACARA SERAH TERIMA BARANG TEMUAN / HILANG</p>
      <h1>${escHtml(textOrDash(report.nama_barang))}</h1>
      <p class="mono">Laporan #${escHtml(reportCode)} · ${escHtml(textOrDash(report.gedung))} · ${escHtml(textOrDash(report.lokasi))} · ${escHtml(formatDateID(report.tanggal))}</p>
    </div>

    <h2>1. Identitas Penerima Barang</h2>
    <table class="kv">
      <tr><td>Kode Klaim / Laporan</td><td class="num">${escHtml(claimCode)} / #${escHtml(reportCode)}</td></tr>
      <tr><td>Kategori Barang</td><td>${escHtml(textOrDash(report.kategori_nama || report.kategori))}</td></tr>
      <tr><td>Nama Penerima</td><td>${escHtml(namaPenerima)}</td></tr>
      <tr><td>NIM</td><td class="num">${escHtml(nimPenerima)}</td></tr>
      <tr><td>Skor Kecocokan Sistem</td><td class="num">${escHtml(skorLabel)}</td></tr>
      <tr><td>Waktu Serah Terima</td><td class="num">${escHtml(handoverAt === '-' ? printedAt : handoverAt)}</td></tr>
      ${catatanHtml}
    </table>

    <h2>2. Checklist Verifikasi Pos Keamanan</h2>
    <table class="kv">${cekRows}</table>

    <h2>3. Pernyataan Bukti Kepemilikan</h2>
    <table>
      <thead><tr><th>No</th><th>Pertanyaan</th><th>Jawaban Penerima</th></tr></thead>
      <tbody>${answersHtml(claim)}</tbody>
    </table>

    <div class="sign-grid">
      <div class="sign-box">
        <p class="sign-role">Petugas Pos Keamanan</p>
        <div class="sign-space"></div>
        <div class="sign-line">${escHtml(petugas || 'Petugas Keamanan Polibatam')}</div>
        <div class="sign-meta">Unit Keamanan Kampus Polibatam</div>
      </div>
      <div class="sign-box">
        <p class="sign-role">Penerima Barang</p>
        <div class="sign-space"></div>
        <div class="sign-line">${escHtml(namaPenerima)}</div>
        <div class="sign-meta">NIM ${escHtml(nimPenerima)}</div>
      </div>
    </div>

    <footer class="doc-foot">
      <span>Dicetak: ${escHtml(printedAt)}</span>
      <span>Dokumen resmi arsip Pos Keamanan Politeknik Negeri Batam.</span>
    </footer>`;
}

export function printHandover(report, claim, petugas) {
  const claimCode = textOrDash(claim?.kode);
  return openPrintWindow(`Serah Terima ${claimCode}`, buildHandoverHtml(report, claim, petugas));
}

export function buildRekapHtml(rekap = {}, reports = [], options = {}) {
  const safeReports = Array.isArray(reports) ? reports : [];
  const total = Number(rekap.total ?? safeReports.length);
  const hilang = Number(rekap.hilang ?? safeReports.filter((r) => r.tipe === 'Hilang').length);
  const ditemukan = Number(rekap.ditemukan ?? safeReports.filter((r) => r.tipe === 'Ditemukan').length);
  const aktif = Number(rekap.aktif ?? safeReports.filter((r) => r.status === 'Aktif').length);
  const cocok = Number(rekap.cocok ?? safeReports.filter((r) => r.status === 'Cocok/Ditemukan').length);
  const dikembalikan = Number(rekap.dikembalikan ?? safeReports.filter((r) => r.status === 'Dikembalikan').length);
  const ditutup = Number(rekap.ditutup ?? safeReports.filter((r) => r.status === 'Ditutup').length);
  const menungguVerifikasi = Number(
    rekap.menungguVerifikasi ?? safeReports.filter((r) => r.verifikasi === 'Menunggu').length
  );
  const resolutionRate = Number(
    rekap.resolutionRate ?? (total > 0 ? Math.round(((dikembalikan + ditutup) / total) * 100) : 0)
  );

  const rows =
    safeReports.length > 0
      ? safeReports
          .map(
            (l) =>
              `<tr>
                <td class="num">#${escHtml(textOrDash(l.kode_laporan))}</td>
                <td>${escHtml(textOrDash(l.nama_barang))}</td>
                <td>${escHtml(textOrDash(l.tipe))}</td>
                <td>${escHtml(textOrDash(l.kategori_nama || l.kategori))}</td>
                <td>${escHtml(textOrDash(l.gedung))}</td>
                <td class="num">${escHtml(formatDateID(l.tanggal))}</td>
                <td>${escHtml(textOrDash(l.status))}</td>
              </tr>`
          )
          .join('')
      : `<tr><td colspan="7" style="text-align:center;color:#62605C;">Tidak ada data laporan pada periode ini.</td></tr>`;

  const katList = Array.isArray(rekap.byKategori) ? rekap.byKategori : [];
  const katRows =
    katList.length > 0
      ? katList
          .map(
            (k) =>
              `<tr><td>${escHtml(textOrDash(k.nama_kategori))}</td><td class="num">${Number(k.count ?? k.jumlah ?? 0)}</td></tr>`
          )
          .join('')
      : `<tr><td colspan="2" style="text-align:center;color:#62605C;">Tidak ada data kategori.</td></tr>`;

  const monthLabel = new Date().toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
  const fromLabel = options.fromDate ? formatDateID(options.fromDate) : '';
  const toLabel = options.toDate ? formatDateID(options.toDate) : '';
  const periodLabel =
    fromLabel || toLabel
      ? `${fromLabel || 'Awal'} — ${toLabel || 'Sekarang'}`
      : `Semua Periode (${monthLabel})`;
  const printedAt = formatDateTimeID(new Date().toISOString());

  return `${renderInstitutionalHeader(`REKAP · ${monthLabel.toUpperCase()}`, 'Laporan Rekapitulasi Lost & Found Kampus')}
    <div class="doc-head">
      <p class="mono">REKAPITULASI DATA BARANG HILANG &amp; DITEMUKAN</p>
      <h1>Laporan Operasional Pos Keamanan</h1>
      <p class="mono">Periode: ${escHtml(periodLabel)} · Total ${total} laporan tercatat</p>
    </div>

    <div class="kpi-grid">
      <div class="kpi-cell"><p class="kpi-label">Total Laporan</p><p class="kpi-val">${total}</p></div>
      <div class="kpi-cell"><p class="kpi-label">Hilang / Temuan</p><p class="kpi-val">${hilang} / ${ditemukan}</p></div>
      <div class="kpi-cell"><p class="kpi-label">Dikembalikan</p><p class="kpi-val">${dikembalikan}</p></div>
      <div class="kpi-cell"><p class="kpi-label">Penyelesaian</p><p class="kpi-val">${resolutionRate}%</p></div>
    </div>

    <h2>1. Ringkasan Status &amp; Distribusi Kategori</h2>
    <table class="kv" style="margin-bottom:14px;">
      <tr><td>Aktif / Cocok / Dikembalikan / Ditutup</td><td class="num">${aktif} · ${cocok} · ${dikembalikan} · ${ditutup}</td></tr>
      <tr><td>Menunggu Verifikasi Petugas</td><td class="num">${menungguVerifikasi}</td></tr>
    </table>

    <table>
      <thead><tr><th>Kategori Barang</th><th style="width:120px;">Jumlah</th></tr></thead>
      <tbody>${katRows}</tbody>
    </table>

    <h2>2. Daftar Transaksi Laporan</h2>
    <table>
      <thead>
        <tr>
          <th>Kode</th>
          <th>Nama Barang</th>
          <th>Tipe</th>
          <th>Kategori</th>
          <th>Gedung</th>
          <th>Tanggal</th>
          <th>Status</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>

    <div class="sign-grid">
      <div class="sign-box">
        <p class="sign-role">Mengetahui, Koordinator Keamanan</p>
        <div class="sign-space"></div>
        <div class="sign-line">Unit Keamanan Kampus</div>
        <div class="sign-meta">Politeknik Negeri Batam</div>
      </div>
      <div class="sign-box">
        <p class="sign-role">Petugas Pos Keamanan</p>
        <div class="sign-space"></div>
        <div class="sign-line">Petugas Jaga FindIt</div>
        <div class="sign-meta">Tanggal Cetak: ${escHtml(printedAt)}</div>
      </div>
    </div>

    <footer class="doc-foot">
      <span>FindIt Polibatam (PRO-13)</span>
      <span>Dicetak: ${escHtml(printedAt)}</span>
    </footer>`;
}

export function printRekap(rekap, reports, options = {}) {
  return openPrintWindow('Rekap FindIt Polibatam', buildRekapHtml(rekap, reports, options));
}
