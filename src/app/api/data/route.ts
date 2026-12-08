import { NextResponse } from 'next/server';
import { getDb, dbAll, persistDb } from '@/lib/db';
import type { Person, Transaction } from '@/lib/types';

export async function GET() {
  try {
    const db = await getDb();
    const people = dbAll<Person>(db, 'SELECT * FROM PEOPLE');
    const transactions = dbAll<Transaction>(db, 'SELECT * FROM TRANSACTIONS');
    const settings = dbAll<{ key: string; value: string }>(
      db,
      'SELECT * FROM SETTINGS'
    );

    return NextResponse.json({
      version: 1,
      exportedAt: new Date().toISOString(),
      people,
      transactions,
      settings,
    });
  } catch (err) {
    console.error('GET /api/data error:', err);
    return NextResponse.json(
      { error: 'Failed to export data' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const db = await getDb();

    if (body.action === 'clear_sample') {
      db.run('BEGIN TRANSACTION;');
      try {
        db.run('DELETE FROM TRANSACTIONS WHERE is_sample = 1');
        db.run('DELETE FROM PEOPLE WHERE is_sample = 1');
        db.run(
          "INSERT OR REPLACE INTO SETTINGS (key, value) VALUES ('sample_seeded', 'cleared')"
        );
        db.run('COMMIT;');
      } catch (e) {
        db.run('ROLLBACK;');
        throw e;
      }
      persistDb(db);
      return NextResponse.json({ ok: true, action: 'clear_sample' });
    }

    if (body.action === 'reset_all') {
      db.run('BEGIN TRANSACTION;');
      try {
        db.run('DELETE FROM TRANSACTIONS');
        db.run('DELETE FROM PEOPLE');
        db.run(
          "INSERT OR REPLACE INTO SETTINGS (key, value) VALUES ('sample_seeded', 'reset')"
        );
        db.run('COMMIT;');
      } catch (e) {
        db.run('ROLLBACK;');
        throw e;
      }
      persistDb(db);
      return NextResponse.json({ ok: true, action: 'reset_all' });
    }

    if (body.action === 'restore') {
      const backup = body.backup;
      if (
        !backup ||
        !Array.isArray(backup.people) ||
        !Array.isArray(backup.transactions)
      ) {
        return NextResponse.json(
          { error: 'Invalid backup file format' },
          { status: 400 }
        );
      }

      db.run('BEGIN TRANSACTION;');
      try {
        db.run('DELETE FROM TRANSACTIONS');
        db.run('DELETE FROM PEOPLE');

        for (const p of backup.people as Person[]) {
          db.run(
            `INSERT INTO PEOPLE (person_id, full_name, phone_number, address, currency_code, created_at, notes, status, is_sample)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              p.person_id,
              p.full_name,
              p.phone_number,
              p.address ?? null,
              p.currency_code,
              p.created_at,
              p.notes ?? null,
              p.status ?? 'ACTIVE',
              p.is_sample ?? 0,
            ]
          );
        }

        for (const t of backup.transactions as Transaction[]) {
          db.run(
            `INSERT INTO TRANSACTIONS (transaction_id, person_id, transaction_type, amount, currency_code, transaction_date, description, notes, created_at, updated_at, is_sample)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              t.transaction_id,
              t.person_id,
              t.transaction_type,
              t.amount,
              t.currency_code,
              t.transaction_date,
              t.description ?? null,
              t.notes ?? null,
              t.created_at,
              t.updated_at,
              t.is_sample ?? 0,
            ]
          );
        }

        db.run('COMMIT;');
      } catch (e) {
        db.run('ROLLBACK;');
        throw e;
      }
      persistDb(db);
      return NextResponse.json({ ok: true, action: 'restore' });
    }

    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  } catch (err) {
    console.error('POST /api/data error:', err);
    return NextResponse.json(
      { error: 'Failed to process data action' },
      { status: 500 }
    );
  }
}
