import { NextResponse } from 'next/server';
import { getDb, dbGet, dbAll, persistDb } from '@/lib/db';
import { calculateAccountSummary } from '@/lib/finance';
import type { Person, Transaction } from '@/lib/types';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const db = await getDb();

    const person = dbGet<Person>(
      db,
      'SELECT * FROM PEOPLE WHERE person_id = ?',
      [id]
    );
    if (!person) {
      return NextResponse.json({ error: 'Person not found' }, { status: 404 });
    }

    const transactions = dbAll<Transaction>(
      db,
      'SELECT * FROM TRANSACTIONS WHERE person_id = ? ORDER BY transaction_date DESC, created_at DESC',
      [id]
    );

    return NextResponse.json({
      person: {
        ...person,
        summary: calculateAccountSummary(transactions),
        transactionCount: transactions.length,
      },
      transactions,
    });
  } catch (err) {
    console.error('GET /api/people/[id] error:', err);
    return NextResponse.json(
      { error: 'Failed to load person' },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const db = await getDb();

    const existing = dbGet<Person>(
      db,
      'SELECT * FROM PEOPLE WHERE person_id = ?',
      [id]
    );
    if (!existing) {
      return NextResponse.json({ error: 'Person not found' }, { status: 404 });
    }

    const full_name =
      body.full_name !== undefined
        ? String(body.full_name).trim()
        : existing.full_name;
    const phone_number =
      body.phone_number !== undefined
        ? String(body.phone_number).trim()
        : existing.phone_number;
    const address =
      body.address !== undefined
        ? body.address
          ? String(body.address).trim()
          : null
        : existing.address;
    const notes =
      body.notes !== undefined
        ? body.notes
          ? String(body.notes).trim()
          : null
        : existing.notes;
    const status =
      body.status === 'ACTIVE' || body.status === 'ARCHIVED'
        ? body.status
        : existing.status;
    const newCurrency =
      body.currency_code === 'QAR' || body.currency_code === 'INR'
        ? body.currency_code
        : existing.currency_code;
    const qar_to_inr_rate =
      body.qar_to_inr_rate !== undefined
        ? body.qar_to_inr_rate === null
          ? null
          : Number(body.qar_to_inr_rate)
        : existing.qar_to_inr_rate ?? null;

    if (!full_name || !phone_number) {
      return NextResponse.json(
        { error: 'Full name and phone number are required' },
        { status: 400 }
      );
    }

    const txCountRow = dbGet<{ cnt: number }>(
      db,
      'SELECT COUNT(*) as cnt FROM TRANSACTIONS WHERE person_id = ?',
      [id]
    );
    const txCount = txCountRow?.cnt ?? 0;

    if (
      newCurrency !== existing.currency_code &&
      txCount > 0 &&
      body.confirmCurrencyMigration !== true
    ) {
      return NextResponse.json(
        {
          error: 'CURRENCY_MIGRATION_REQUIRED',
          message: `This person has ${txCount} existing transaction(s). Changing currency requires explicit migration.`,
          transactionCount: txCount,
        },
        { status: 409 }
      );
    }

    db.run('BEGIN TRANSACTION;');
    try {
      db.run(
        `UPDATE PEOPLE
         SET full_name = ?, phone_number = ?, address = ?, currency_code = ?, notes = ?, status = ?, qar_to_inr_rate = ?
         WHERE person_id = ?`,
        [full_name, phone_number, address, newCurrency, notes, status, qar_to_inr_rate, id]
      );

      if (newCurrency !== existing.currency_code && txCount > 0) {
        db.run(
          'UPDATE TRANSACTIONS SET currency_code = ?, updated_at = ? WHERE person_id = ?',
          [newCurrency, new Date().toISOString(), id]
        );
      }
      db.run('COMMIT;');
    } catch (e) {
      db.run('ROLLBACK;');
      throw e;
    }

    persistDb(db);

    const updated = dbGet<Person>(
      db,
      'SELECT * FROM PEOPLE WHERE person_id = ?',
      [id]
    );
    return NextResponse.json({ person: updated });
  } catch (err) {
    console.error('PATCH /api/people/[id] error:', err);
    return NextResponse.json(
      { error: 'Failed to update person' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const db = await getDb();

    const existing = dbGet<Person>(
      db,
      'SELECT * FROM PEOPLE WHERE person_id = ?',
      [id]
    );
    if (!existing) {
      return NextResponse.json({ error: 'Person not found' }, { status: 404 });
    }

    db.run('DELETE FROM PEOPLE WHERE person_id = ?', [id]);
    persistDb(db);

    return NextResponse.json({ deleted: true });
  } catch (err) {
    console.error('DELETE /api/people/[id] error:', err);
    return NextResponse.json(
      { error: 'Failed to delete person' },
      { status: 500 }
    );
  }
}
