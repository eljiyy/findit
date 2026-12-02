// Official Institutional Print-Ready PDF Window Generators for FindIt Polibatam

const STEPS = ['Diajukan', 'Verifikasi Bukti', 'Serah Terima'];

export function escHtml(value) {
  return String(value ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])
  );
}

function formatDateID(iso) {
  if (!iso) return '-';
  const raw = String(iso).trim();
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
      <div class="doc-tag">${escHtml(docCode)}</div>
    </header>
    <div class="kop-sub-rule"></div>
  `;
}

/** Opens a print-ready window; the browser's print dialog saves it as PDF. Returns false if blocked. */
function openPrintWindow(title, body) {
  const w = window.open('', '_blank', 'width=880,height=980');
  if (!w) return false;
  w.document.write(
    `<!doctype html><html lang="id"><head><meta charset="utf-8"><title>${escHtml(title)}</title><style>${STYLE}</style></head><body>${body}<script>window.onload=function(){window.print()}</script></body></html>`
  );
  w.document.close();
  return true;
}

const answersHtml = (claim) =>
  (claim.jawaban || [])
    .map(
      (a, i) =>
        `<tr><td class="num" style="width:36px;text-align:center;">${i + 1}</td><td style="width:42%;color:#62605C;">${escHtml(a.pertanyaan)}</td><td>${escHtml(a.jawaban)}</td></tr>`
    )
    .join('');

export function printClaimProof(report, claim, completed) {
  const stepsRows = STEPS.map(
    (s, i) =>
      `<tr><td class="num" style="width:36px;text-align:center;">${i + 1}</td><td>${s}</td><td class="num">${i < completed ? 'Selesai' : i === completed ? 'Berjalan' : 'Menunggu'}</td></tr>`
  ).join('');
  const printedAt = formatDateTimeID(new Date().toISOString());

  return openPrintWindow(
    `Bukti Klaim ${claim.kode}`,
    `${renderInstitutionalHeader(claim.kode, 'Formulir Tanda Terima Pengajuan Klaim')}
    <div class="doc-head">
      <p class="mono">BUKTI PENGAJUAN KLAIM KEPEMILIKAN BARANG</p>
      <h1>${escHtml(report.nama_barang)}</h1>
      <p class="mono">Laporan #${escHtml(report.kode_laporan)} · ${escHtml(report.gedung)} · ${escHtml(report.lokasi)}</p>
    </div>

    <h2>1. Informasi Pengaju &amp; Barang</h2>
    <table class="kv">
      <tr><td>Kode Klaim / Laporan</td><td class="num">${escHtml(claim.kode)} / #${escHtml(report.kode_laporan)}</td></tr>
      <tr><td>Nama Pengaju</td><td>${escHtml(claim.nama)}</td></tr>
      <tr><td>NIM</td><td class="num">${escHtml(claim.nim)}</td></tr>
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
        <div class="sign-line">${escHtml(claim.nama)}</div>
        <div class="sign-meta">NIM ${escHtml(claim.nim)}</div>
      </div>
    </div>

    <footer class="doc-foot">
      <span>Dicetak: ${escHtml(printedAt)}</span>
      <span>Tunjukkan bersama KTM asli saat verifikasi di Pos Keamanan.</span>
    </footer>`
  );
}

export function printHandover(report, claim, petugas) {
  const cek = claim.cek || {};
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

  return openPrintWindow(
    `Serah Terima ${claim.kode}`,
    `${renderInstitutionalHeader(claim.kode, 'Berita Acara Serah Terima Barang')}
    <div class="doc-head">
      <p class="mono">BERITA ACARA SERAH TERIMA BARANG TEMUAN / HILANG</p>
      <h1>${escHtml(report.nama_barang)}</h1>
      <p class="mono">Laporan #${escHtml(report.kode_laporan)} · ${escHtml(report.gedung)} · ${escHtml(report.lokasi)} · ${escHtml(formatDateID(report.tanggal))}</p>
    </div>

    <h2>1. Identitas Penerima Barang</h2>
    <table class="kv">
      <tr><td>Kode Klaim / Laporan</td><td class="num">${escHtml(claim.kode)} / #${escHtml(report.kode_laporan)}</td></tr>
      <tr><td>Nama Penerima</td><td>${escHtml(claim.nama)}</td></tr>
      <tr><td>NIM</td><td class="num">${escHtml(claim.nim)}</td></tr>
      <tr><td>Skor Kecocokan Sistem</td><td class="num">${claim.skor ?? '-'}%</td></tr>
      <tr><td>Waktu Serah Terima</td><td class="num">${escHtml(printedAt)}</td></tr>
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
        <div class="sign-line">${escHtml(claim.nama)}</div>
        <div class="sign-meta">NIM ${escHtml(claim.nim)}</div>
      </div>
    </div>

    <footer class="doc-foot">
      <span>Dicetak: ${escHtml(printedAt)}</span>
      <span>Dokumen resmi arsip Pos Keamanan Politeknik Negeri Batam.</span>
    </footer>`
  );
}

export function printRekap(rekap, reports) {
  const rows = reports
    .map(
      (l) =>
        `<tr>
          <td class="num">#${escHtml(l.kode_laporan)}</td>
          <td>${escHtml(l.nama_barang)}</td>
          <td>${escHtml(l.tipe)}</td>
          <td>${escHtml(l.kategori_nama)}</td>
          <td>${escHtml(l.gedung)}</td>
          <td class="num">${escHtml(formatDateID(l.tanggal))}</td>
          <td>${escHtml(l.status)}</td>
        </tr>`
    )
    .join('');

  const katRows = (rekap.byKategori || [])
    .map((k) => `<tr><td>${escHtml(k.nama_kategori)}</td><td class="num">${k.count}</td></tr>`)
    .join('');

  const monthLabel = new Date().toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
  const printedAt = formatDateTimeID(new Date().toISOString());

  return openPrintWindow(
    'Rekap FindIt Polibatam',
    `${renderInstitutionalHeader(`REKAP · ${monthLabel.toUpperCase()}`, 'Laporan Rekapitulasi Lost & Found Kampus')}
    <div class="doc-head">
      <p class="mono">REKAPITULASI DATA BARANG HILANG &amp; DITEMUKAN</p>
      <h1>Laporan Operasional Pos Keamanan</h1>
      <p class="mono">Periode Cetak: ${escHtml(monthLabel)} · Total ${rekap.total} laporan tercatat</p>
    </div>

    <div class="kpi-grid">
      <div class="kpi-cell"><p class="kpi-label">Total Laporan</p><p class="kpi-val">${rekap.total}</p></div>
      <div class="kpi-cell"><p class="kpi-label">Hilang / Temuan</p><p class="kpi-val">${rekap.hilang} / ${rekap.ditemukan}</p></div>
      <div class="kpi-cell"><p class="kpi-label">Dikembalikan</p><p class="kpi-val">${rekap.dikembalikan}</p></div>
      <div class="kpi-cell"><p class="kpi-label">Penyelesaian</p><p class="kpi-val">${rekap.resolutionRate}%</p></div>
    </div>

    <h2>1. Ringkasan Status &amp; Distribusi Kategori</h2>
    <table class="kv" style="margin-bottom:14px;">
      <tr><td>Aktif / Cocok / Dikembalikan / Ditutup</td><td class="num">${rekap.aktif} · ${rekap.cocok} · ${rekap.dikembalikan} · ${rekap.ditutup}</td></tr>
      <tr><td>Menunggu Verifikasi Petugas</td><td class="num">${rekap.menungguVerifikasi ?? 0}</td></tr>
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
    </footer>`
  );
}
