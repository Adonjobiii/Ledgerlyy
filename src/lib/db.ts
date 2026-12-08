import initSqlJs, { type Database } from 'sql.js';
import fs from 'fs';
import path from 'path';
import type { AppSettings } from './types';

const DATA_DIR = path.join(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'ledgerly.db');

const globalForDb = globalThis as unknown as {
  __ledgerlySqlDb?: Database;
  __ledgerlyDbPromise?: Promise<Database>;
};

export function persistDb(db: Database) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const data = db.export();
  fs.writeFileSync(DB_PATH, Buffer.from(data));
}

function queryOne<T = Record<string, unknown>>(
  db: Database,
  sql: string,
  params: (string | number | null)[] = []
): T | undefined {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  if (stmt.step()) {
    const row = stmt.getAsObject() as T;
    stmt.free();
    return row;
  }
  stmt.free();
  return undefined;
}

function initSchema(db: Database) {
  db.run('PRAGMA foreign_keys = ON;');

  db.run(`
    CREATE TABLE IF NOT EXISTS PEOPLE (
      person_id TEXT PRIMARY KEY,
      full_name TEXT NOT NULL,
      phone_number TEXT NOT NULL,
      address TEXT,
      currency_code TEXT NOT NULL CHECK (currency_code IN ('QAR', 'INR')),
      created_at TEXT NOT NULL,
      notes TEXT,
      status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'ARCHIVED')),
      qar_to_inr_rate REAL,
      is_sample INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS TRANSACTIONS (
      transaction_id TEXT PRIMARY KEY,
      person_id TEXT NOT NULL,
      transaction_type TEXT NOT NULL CHECK (transaction_type IN ('GIVEN', 'RECEIVED')),
      amount REAL NOT NULL CHECK (amount > 0),
      currency_code TEXT NOT NULL CHECK (currency_code IN ('QAR', 'INR')),
      transaction_date TEXT NOT NULL,
      description TEXT,
      notes TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      is_sample INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (person_id) REFERENCES PEOPLE(person_id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS SETTINGS (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS LOANS (
      loan_id TEXT PRIMARY KEY,
      person_id TEXT NOT NULL,
      amount_given REAL NOT NULL CHECK (amount_given > 0),
      date_given TEXT NOT NULL,
      currency_code TEXT NOT NULL CHECK (currency_code IN ('QAR', 'INR')),
      notes TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (person_id) REFERENCES PEOPLE(person_id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS INSTALMENTS (
      instalment_id TEXT PRIMARY KEY,
      loan_id TEXT NOT NULL,
      instalment_number INTEGER NOT NULL,
      scheduled_amount REAL NOT NULL CHECK (scheduled_amount >= 0),
      scheduled_date TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (loan_id) REFERENCES LOANS(loan_id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS PAYMENTS (
      payment_id TEXT PRIMARY KEY,
      instalment_id TEXT NOT NULL,
      loan_id TEXT NOT NULL,
      person_id TEXT NOT NULL,
      amount_received REAL NOT NULL CHECK (amount_received > 0),
      payment_date TEXT NOT NULL,
      currency_code TEXT NOT NULL CHECK (currency_code IN ('QAR', 'INR')),
      notes TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (instalment_id) REFERENCES INSTALMENTS(instalment_id) ON DELETE CASCADE,
      FOREIGN KEY (loan_id) REFERENCES LOANS(loan_id) ON DELETE CASCADE,
      FOREIGN KEY (person_id) REFERENCES PEOPLE(person_id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS INVESTMENTS (
      investment_id TEXT PRIMARY KEY,
      investment_name TEXT NOT NULL,
      phone_number TEXT,
      description TEXT,
      original_amount REAL NOT NULL CHECK (original_amount > 0),
      currency_code TEXT NOT NULL CHECK (currency_code IN ('QAR', 'INR')),
      investment_date TEXT NOT NULL,
      notes TEXT,
      status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'PARTIALLY_RECOVERED', 'FULLY_RECOVERED', 'LOSS_CLOSED', 'PROFITABLE')),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS INVESTMENT_RECOVERIES (
      recovery_id TEXT PRIMARY KEY,
      investment_id TEXT NOT NULL,
      amount_returned REAL NOT NULL CHECK (amount_returned > 0),
      return_date TEXT NOT NULL,
      currency_code TEXT NOT NULL CHECK (currency_code IN ('QAR', 'INR')),
      notes TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (investment_id) REFERENCES INVESTMENTS(investment_id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS INVESTMENT_LOSSES (
      loss_id TEXT PRIMARY KEY,
      investment_id TEXT NOT NULL,
      amount_declared_lost REAL NOT NULL CHECK (amount_declared_lost > 0),
      loss_date TEXT NOT NULL,
      reason TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (investment_id) REFERENCES INVESTMENTS(investment_id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_people_name ON PEOPLE(full_name);
    CREATE INDEX IF NOT EXISTS idx_people_currency ON PEOPLE(currency_code);
    CREATE INDEX IF NOT EXISTS idx_tx_person ON TRANSACTIONS(person_id);
    CREATE INDEX IF NOT EXISTS idx_tx_date ON TRANSACTIONS(transaction_date);
    CREATE INDEX IF NOT EXISTS idx_tx_currency ON TRANSACTIONS(currency_code);
    CREATE INDEX IF NOT EXISTS idx_loans_person ON LOANS(person_id);
    CREATE INDEX IF NOT EXISTS idx_instalments_loan ON INSTALMENTS(loan_id);
    CREATE INDEX IF NOT EXISTS idx_instalments_date ON INSTALMENTS(scheduled_date);
    CREATE INDEX IF NOT EXISTS idx_payments_instalment ON PAYMENTS(instalment_id);
    CREATE INDEX IF NOT EXISTS idx_payments_person ON PAYMENTS(person_id);
    CREATE INDEX IF NOT EXISTS idx_payments_date ON PAYMENTS(payment_date);
    CREATE INDEX IF NOT EXISTS idx_inv_currency ON INVESTMENTS(currency_code);
    CREATE INDEX IF NOT EXISTS idx_inv_date ON INVESTMENTS(investment_date);
    CREATE INDEX IF NOT EXISTS idx_inv_rec_inv ON INVESTMENT_RECOVERIES(investment_id);
    CREATE INDEX IF NOT EXISTS idx_inv_rec_date ON INVESTMENT_RECOVERIES(return_date);
    CREATE INDEX IF NOT EXISTS idx_inv_loss_inv ON INVESTMENT_LOSSES(investment_id);
    CREATE INDEX IF NOT EXISTS idx_inv_loss_date ON INVESTMENT_LOSSES(loss_date);
  `);

  try {
    db.run('ALTER TABLE PEOPLE ADD COLUMN qar_to_inr_rate REAL;');
  } catch {
    // Column already exists
  }

  const defaultSettings: AppSettings = {
    theme: 'light',
    dateFormat: 'YYYY-MM-DD',
    numberFormat: 'en-US',
    defaultCurrency: 'QAR',
    qarToInrRate: null,
  };

  for (const [k, v] of Object.entries(defaultSettings)) {
    db.run('INSERT OR IGNORE INTO SETTINGS (key, value) VALUES (?, ?)', [
      k,
      String(v),
    ]);
  }

  persistDb(db);
}

export function seedSampleData(db: Database) {
  const now = new Date().toISOString();
  const insertPerson = `
    INSERT INTO PEOPLE (person_id, full_name, phone_number, address, currency_code, created_at, notes, status, is_sample)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'ACTIVE', 1)
  `;
  const insertTx = `
    INSERT INTO TRANSACTIONS (transaction_id, person_id, transaction_type, amount, currency_code, transaction_date, description, notes, created_at, updated_at, is_sample)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
  `;

  db.run('BEGIN TRANSACTION;');
  try {
    db.run(insertPerson, [
      'per_sample_1',
      'Tariq Al-Mansoori',
      '+974 5512 3490',
      'West Bay, Doha',
      'QAR',
      now,
      'Business inventory short-term bridge',
    ]);
    db.run(insertPerson, [
      'per_sample_2',
      'Arjun Nair',
      '+91 98470 11223',
      'Kochi, Kerala',
      'INR',
      now,
      'Medical & family support',
    ]);
    db.run(insertPerson, [
      'per_sample_3',
      'Faisal Al-Kuwari',
      '+974 6620 8841',
      'Al Sadd, Doha',
      'QAR',
      now,
      'Vehicle repair & settlement',
    ]);
    db.run(insertPerson, [
      'per_sample_4',
      'Priya Sharma',
      '+91 98201 44556',
      'Mumbai, Maharashtra',
      'INR',
      now,
      'Freelance equipment advance',
    ]);

    db.run(insertTx, ['tx_s_1', 'per_sample_1', 'GIVEN', 8000, 'QAR', '2026-09-10', 'Initial inventory advance', 'Bank transfer', now, now]);
    db.run(insertTx, ['tx_s_2', 'per_sample_1', 'GIVEN', 4000, 'QAR', '2026-10-05', 'Additional stock', null, now, now]);
    db.run(insertTx, ['tx_s_3', 'per_sample_1', 'RECEIVED', 5000, 'QAR', '2026-10-28', 'First installment', null, now, now]);
    db.run(insertTx, ['tx_s_4', 'per_sample_1', 'RECEIVED', 4500, 'QAR', '2026-11-18', 'Second installment', null, now, now]);

    db.run(insertTx, ['tx_s_5', 'per_sample_2', 'GIVEN', 50000, 'INR', '2026-08-15', 'Hospital bill support', null, now, now]);
    db.run(insertTx, ['tx_s_6', 'per_sample_2', 'RECEIVED', 30000, 'INR', '2026-10-02', 'Partial repayment', null, now, now]);
    db.run(insertTx, ['tx_s_7', 'per_sample_2', 'RECEIVED', 25000, 'INR', '2026-11-22', 'Final settlement + appreciation', null, now, now]);

    db.run(insertTx, ['tx_s_8', 'per_sample_3', 'GIVEN', 5000, 'QAR', '2026-10-12', 'Car repair loan', null, now, now]);
    db.run(insertTx, ['tx_s_9', 'per_sample_3', 'RECEIVED', 5000, 'QAR', '2026-11-30', 'Full repayment', null, now, now]);

    db.run(insertTx, ['tx_s_10', 'per_sample_4', 'GIVEN', 25000, 'INR', '2026-11-04', 'Camera lens purchase', null, now, now]);
    db.run(insertTx, ['tx_s_11', 'per_sample_4', 'RECEIVED', 10000, 'INR', '2026-12-01', 'First repayment', null, now, now]);

    db.run('COMMIT;');
  } catch (err) {
    db.run('ROLLBACK;');
    throw err;
  }
}

export async function getDb(): Promise<Database> {
  if (globalForDb.__ledgerlySqlDb) {
    return globalForDb.__ledgerlySqlDb;
  }
  if (!globalForDb.__ledgerlyDbPromise) {
    globalForDb.__ledgerlyDbPromise = (async () => {
      const SQL = await initSqlJs({
        locateFile: (file) =>
          path.join(process.cwd(), 'node_modules', 'sql.js', 'dist', file),
      });
      let db: Database;
      if (fs.existsSync(DB_PATH)) {
        const buffer = fs.readFileSync(DB_PATH);
        db = new SQL.Database(buffer);
      } else {
        db = new SQL.Database();
      }
      initSchema(db);
      globalForDb.__ledgerlySqlDb = db;
      return db;
    })();
  }
  return globalForDb.__ledgerlyDbPromise;
}

export function dbAll<T = Record<string, unknown>>(
  db: Database,
  sql: string,
  params: (string | number | null)[] = []
): T[] {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const rows: T[] = [];
  while (stmt.step()) {
    rows.push(stmt.getAsObject() as T);
  }
  stmt.free();
  return rows;
}

export function dbGet<T = Record<string, unknown>>(
  db: Database,
  sql: string,
  params: (string | number | null)[] = []
): T | undefined {
  return queryOne<T>(db, sql, params);
}
