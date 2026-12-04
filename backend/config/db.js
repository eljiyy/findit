import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '..', '.env') });
dotenv.config();

/**
 * Builds mysql2 connection/pool options with Cloud MySQL SSL & port support
 * while keeping local XAMPP defaults seamless.
 */
export function buildDbConfig(overrides = {}) {
  const config = {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD ?? '',
    database: process.env.DB_NAME || 'findit_polibatam',
    dateStrings: true,
    connectTimeout: 15000,
    ...overrides,
  };

  const sslFlag = String(process.env.DB_SSL || '').trim().toLowerCase();
  if (sslFlag === 'true' || sslFlag === '1' || sslFlag === 'required') {
    config.ssl = { rejectUnauthorized: false };
  }

  return config;
}

const pool = mysql.createPool(
  buildDbConfig({
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
  })
);

export async function verifyConnection() {
  const conn = await pool.getConnection();
  try {
    await conn.ping();
  } finally {
    conn.release();
  }
}

/**
 * Safe idempotent startup migrations for active XAMPP & Cloud MySQL databases:
 * 1. Ensures `accounts.avatar_url` column exists (MySQL 8.0 + MariaDB 10.4 compatible).
 * 2. Updates any existing demo rows named "Yusuf Ramadhan" -> "Yusuf Fauzi" without losing reports.
 */
export async function ensureSchemaMigrations() {
  const dbName = process.env.DB_NAME || 'findit_polibatam';
  const conn = await pool.getConnection();
  try {
    const [cols] = await conn.query(
      `SELECT COLUMN_NAME
       FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'accounts' AND COLUMN_NAME = 'avatar_url'
       LIMIT 1`,
      [dbName]
    );
    if (cols.length === 0) {
      await conn.query('ALTER TABLE `accounts` ADD COLUMN `avatar_url` VARCHAR(255) NULL DEFAULT NULL AFTER `nohp`');
    }

    await conn.query(
      `UPDATE accounts
       SET nama = 'Yusuf Fauzi',
           email = CASE
             WHEN LOWER(email) = 'yusuf.ramadhan@students.polibatam.ac.id' THEN 'yusuf.fauzi@students.polibatam.ac.id'
             ELSE email
           END
       WHERE nama = 'Yusuf Ramadhan' OR LOWER(email) = 'yusuf.ramadhan@students.polibatam.ac.id'`
    );
    await conn.query(
      `UPDATE pelapor
       SET nama = 'Yusuf Fauzi',
           kontak = CASE
             WHEN LOWER(kontak) = 'yusuf.ramadhan@students.polibatam.ac.id' THEN 'yusuf.fauzi@students.polibatam.ac.id'
             ELSE kontak
           END
       WHERE nama = 'Yusuf Ramadhan'`
    );
    await conn.query(
      `UPDATE pelapor
       SET nim = '33126057'
       WHERE nama = 'Yusuf Fauzi' AND nim = '3312601057'`
    );
    await conn.query(`UPDATE klaim_barang SET nama = 'Yusuf Fauzi' WHERE nama = 'Yusuf Ramadhan'`);

    // Ensure Fitra Luqmanul Safa (NIM 3312601056) student account exists on existing DBs
    const [fitraRows] = await conn.query('SELECT id FROM accounts WHERE nim = ? LIMIT 1', ['3312601056']);
    if (fitraRows.length === 0) {
      await conn.query(
        `INSERT INTO accounts (nim, nama, email, nohp, password_hash, role)
         VALUES ('3312601056', 'Fitra Luqmanul Safa', 'fitra.safa@students.polibatam.ac.id', '081234560011', '$2a$10$gRhskP/jriXOKcdapGkn2uS4mquf67xxXYtrIqc5VZN6fBVAjwVrG', 'mahasiswa')`
      );
    }
  } finally {
    conn.release();
  }
}

export default pool;
