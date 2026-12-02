import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';
import { buildDbConfig } from '../config/db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SQL_FILE_PATH = path.resolve(__dirname, 'findit_polibatam.sql');

/**
 * Splits a SQL dump into executable statements while ignoring comments,
 * CREATE DATABASE, and USE statements (so it works on both local XAMPP and Cloud MySQL
 * where DB_NAME may differ from `findit_polibatam`).
 */
function extractExecutableSql(rawSql) {
  const withoutBlockComments = rawSql.replace(/\/\*[\s\S]*?\*\//g, '');
  const cleanedLines = withoutBlockComments
    .split(/\r?\n/)
    .filter((line) => !line.trim().startsWith('--'));

  const statements = [];
  let buffer = '';
  let inSingleQuote = false;
  let escaped = false;

  const joined = cleanedLines.join('\n');
  for (let i = 0; i < joined.length; i += 1) {
    const ch = joined[i];
    buffer += ch;

    if (escaped) {
      escaped = false;
      continue;
    }
    if (ch === '\\' && inSingleQuote) {
      escaped = true;
      continue;
    }
    if (ch === "'") {
      inSingleQuote = !inSingleQuote;
      continue;
    }
    if (ch === ';' && !inSingleQuote) {
      const stmt = buffer.trim();
      buffer = '';
      if (!stmt || stmt === ';') continue;
      if (/^CREATE\s+DATABASE\b/i.test(stmt)) continue;
      if (/^USE\s+/i.test(stmt)) continue;
      statements.push(stmt);
    }
  }

  const tail = buffer.trim();
  if (tail && !/^CREATE\s+DATABASE\b/i.test(tail) && !/^USE\s+/i.test(tail)) {
    statements.push(tail);
  }

  return statements;
}

/**
 * Cleanly resets and re-seeds all 5 FindIt tables
 * (`accounts`, `kategori_barang`, `pelapor`, `laporan_barang`, `klaim_barang`)
 * directly from `backend/database/findit_polibatam.sql`.
 */
export async function resetDemoDatabaseFromSql({ ensureDatabase = false } = {}) {
  const rawSql = await fs.readFile(SQL_FILE_PATH, 'utf8');
  const statements = extractExecutableSql(rawSql);
  if (statements.length === 0) {
    throw new Error('File SQL findit_polibatam.sql kosong atau tidak valid.');
  }

  const dbName = process.env.DB_NAME || 'findit_polibatam';

  if (ensureDatabase) {
    const rootCfg = buildDbConfig();
    delete rootCfg.database;
    const bootstrapConn = await mysql.createConnection(rootCfg);
    try {
      await bootstrapConn.query(
        `CREATE DATABASE IF NOT EXISTS \`${dbName.replace(/`/g, '')}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
      );
    } catch {
      // Cloud MySQL users often do not have CREATE DATABASE privilege; proceed to connect directly.
    } finally {
      await bootstrapConn.end();
    }
  }

  const conn = await mysql.createConnection(buildDbConfig());
  try {
    await conn.query('SET FOREIGN_KEY_CHECKS = 0');
    for (const stmt of statements) {
      await conn.query(stmt);
    }
    await conn.query('SET FOREIGN_KEY_CHECKS = 1');

    const [[counts]] = await conn.query(`
      SELECT
        (SELECT COUNT(*) FROM accounts) AS accounts,
        (SELECT COUNT(*) FROM kategori_barang) AS kategori,
        (SELECT COUNT(*) FROM pelapor) AS pelapor,
        (SELECT COUNT(*) FROM laporan_barang) AS laporan,
        (SELECT COUNT(*) FROM klaim_barang) AS klaim
    `);

    return {
      database: dbName,
      counts: {
        accounts: Number(counts.accounts || 0),
        kategori: Number(counts.kategori || 0),
        pelapor: Number(counts.pelapor || 0),
        laporan: Number(counts.laporan || 0),
        klaim: Number(counts.klaim || 0),
      },
    };
  } catch (err) {
    await conn.query('SET FOREIGN_KEY_CHECKS = 1').catch(() => {});
    throw err;
  } finally {
    await conn.end();
  }
}
