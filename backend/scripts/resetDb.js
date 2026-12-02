import 'dotenv/config';
import { resetDemoDatabaseFromSql } from '../database/resetDemoDb.js';

async function main() {
  console.log('[FindIt] Mereset database dari backend/database/findit_polibatam.sql ...');
  const result = await resetDemoDatabaseFromSql({ ensureDatabase: true });
  console.log(`[FindIt] Reset selesai pada database "${result.database}":`);
  console.log(
    `  accounts=${result.counts.accounts}, kategori_barang=${result.counts.kategori}, pelapor=${result.counts.pelapor}, laporan_barang=${result.counts.laporan}, klaim_barang=${result.counts.klaim}`
  );
  process.exit(0);
}

main().catch((err) => {
  console.error('[FindIt] Gagal mereset database:', err.message);
  process.exit(1);
});
