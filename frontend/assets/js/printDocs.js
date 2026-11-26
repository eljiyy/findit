// Print-ready PDF window generators for FindIt Polibatam

const STEPS = ['Diajukan', 'Verifikasi Bukti', 'Serah Terima'];

export function escHtml(value) {
  return String(value ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])
  );
}

function formatDateID(iso) {
  if (!iso) return '-';
  const clean = String(iso).slice(0, 10);
  const d = new Date(`${clean}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

const STYLE = `
body{font-family:Inter,system-ui,sans-serif;color:#1A1A19;margin:48px;line-height:1.5}
h1{font-size:28px;letter-spacing:-.02em;margin:4px 0 0}
.mono{font-family:'JetBrains Mono',ui-monospace,monospace;font-size:12px;color:#62605C}
h2{font-size:12px;letter-spacing:.1em;text-transform:uppercase;margin:32px 0 8px}
table{width:100%;border-collapse:collapse}
td,th{border-top:1px solid #E3E1DC;padding:10px 8px 10px 0;font-size:13px;text-align:left;vertical-align:top}
th{font-family:'JetBrains Mono',monospace;font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:#62605C}
.kv td:first-child{width:36%;color:#62605C}
ol{padding-left:20px;font-size:14px}li{margin-bottom:10px}
.sign{display:flex;gap:48px;margin-top:64px}.sign div{flex:1;border-top:1px solid #1A1A19;padding-top:8px;font-size:12px}
`;

/** Opens a print-ready window; the browser's print dialog saves it as PDF. Returns false if blocked. */
function openPrintWindow(title, body) {
  const w = window.open('', '_blank', 'width=860,height=980');
  if (!w) return false;
  w.document.write(
    `<!doctype html><html lang="id"><head><meta charset="utf-8"><title>${escHtml(title)}</title><style>${STYLE}</style></head><body>${body}<script>window.onload=function(){window.print()}</script></body></html>`
  );
  w.document.close();
  return true;
}

const answersHtml = (claim) =>
  (claim.jawaban || [])
    .map((a, i) => `<li><strong>${i + 1}. ${escHtml(a.pertanyaan)}</strong><br>${escHtml(a.jawaban)}</li>`)
    .join('');

export function printClaimProof(report, claim, completed) {
  const steps = STEPS.map(
    (s, i) => `<li>${s} — ${i < completed ? 'Selesai' : i === completed ? 'Berjalan' : 'Menunggu'}</li>`
  ).join('');
  return openPrintWindow(
    `Bukti Klaim ${claim.kode}`,
    `<p class="mono">FINDIT POLIBATAM · BUKTI KLAIM ${escHtml(claim.kode)}</p>
<h1>${escHtml(report.nama_barang)}</h1>
<p class="mono">#${escHtml(report.kode_laporan)} · ${escHtml(report.lokasi)}</p>
<h2>Data klaim</h2><table class="kv">
<tr><td>Pengaju</td><td>${escHtml(claim.nama)} (${escHtml(claim.nim)})</td></tr>
<tr><td>Diajukan</td><td>${escHtml(new Date(claim.diajukan).toLocaleString('id-ID'))}</td></tr>
<tr><td>Lampiran</td><td>${escHtml(claim.lampiran || 'Tidak ada')}</td></tr></table>
<h2>Status</h2><ol>${steps}</ol>
<h2>Jawaban verifikasi</h2><ol>${answersHtml(claim)}</ol>
<p class="mono">Dibuat ${escHtml(new Date().toLocaleString('id-ID'))}. Tunjukkan bersama KTM saat serah terima.</p>`
  );
}

export function printHandover(report, claim, petugas) {
  const cek = claim.cek;
  const cekRows = cek
    ? [
        ['Identitas KTM', cek.ktm],
        ['Bukti foto', cek.foto],
        ['Kecocokan waktu/lokasi', cek.waktu],
        ['Konfirmasi saksi', cek.saksi],
      ]
        .map(([k, v]) => `<tr><td>${k}</td><td>${v ? '✓ Terverifikasi' : '— Tidak diperiksa'}</td></tr>`)
        .join('')
    : '';
  return openPrintWindow(
    `Serah Terima ${claim.kode}`,
    `<p class="mono">FINDIT POLIBATAM · BUKTI SERAH TERIMA · ${escHtml(claim.kode)}</p>
<h1>${escHtml(report.nama_barang)}</h1>
<p class="mono">#${escHtml(report.kode_laporan)} · ${escHtml(report.lokasi)} · ${escHtml(formatDateID(report.tanggal))}</p>
<h2>Penerima</h2><table class="kv">
<tr><td>Nama</td><td>${escHtml(claim.nama)}</td></tr>
<tr><td>NIM</td><td>${escHtml(claim.nim)}</td></tr>
<tr><td>Skor kecocokan</td><td>${claim.skor ?? '-'}%</td></tr>
<tr><td>Diserahkan</td><td>${escHtml(new Date().toLocaleString('id-ID'))}</td></tr></table>
<h2>Checklist verifikasi</h2><table class="kv">${cekRows}</table>
<h2>Jawaban verifikasi</h2><ol>${answersHtml(claim)}</ol>
<div class="sign"><div>Petugas Pos Keamanan<br>${escHtml(petugas)}</div><div>Penerima<br>${escHtml(claim.nama)}</div></div>`
  );
}

export function printRekap(rekap, reports) {
  const rows = reports
    .map(
      (l) =>
        `<tr><td>#${escHtml(l.kode_laporan)}</td><td>${escHtml(l.nama_barang)}</td><td>${escHtml(l.tipe)}</td><td>${escHtml(l.kategori_nama)}</td><td>${escHtml(l.gedung)}</td><td>${escHtml(formatDateID(l.tanggal))}</td><td>${escHtml(l.status)}</td></tr>`
    )
    .join('');
  const kat = (rekap.byKategori || [])
    .map((k) => `<tr><td>${escHtml(k.nama_kategori)}</td><td>${k.count}</td></tr>`)
    .join('');
  return openPrintWindow(
    'Rekap FindIt Polibatam',
    `<p class="mono">FINDIT POLIBATAM · REKAP LAPORAN · ${escHtml(new Date().toLocaleDateString('id-ID', { month: 'long', year: 'numeric' }))}</p>
<h1>Rekap laporan barang</h1>
<table class="kv">
<tr><td>Total laporan</td><td>${rekap.total}</td></tr>
<tr><td>Hilang / Ditemukan</td><td>${rekap.hilang} / ${rekap.ditemukan}</td></tr>
<tr><td>Aktif · Cocok · Dikembalikan · Ditutup</td><td>${rekap.aktif} · ${rekap.cocok} · ${rekap.dikembalikan} · ${rekap.ditutup}</td></tr>
<tr><td>Tingkat penyelesaian</td><td>${rekap.resolutionRate}%</td></tr></table>
<h2>Per kategori</h2><table class="kv">${kat}</table>
<h2>Daftar laporan</h2><table><tr><th>Kode</th><th>Barang</th><th>Tipe</th><th>Kategori</th><th>Gedung</th><th>Tanggal</th><th>Status</th></tr>${rows}</table>`
  );
}
