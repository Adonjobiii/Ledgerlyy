import { NextResponse } from 'next/server';
import { getDb, dbGet, persistDb } from '@/lib/db';
import type { Transaction } from '@/lib/types';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const db = await getDb();

    const existing = dbGet<Transaction>(
      db,
      'SELECT * FROM TRANSACTIONS WHERE transaction_id = ?',
      [id]
    );
    if (!existing) {
      return NextResponse.json(
        { error: 'Transaction not found' },
        { status: 404 }
      );
    }

    const transaction_type =
      body.transaction_type === 'GIVEN' || body.transaction_type === 'RECEIVED'
        ? body.transaction_type
        : existing.transaction_type;

    const amount =
      body.amount !== undefined ? Number(body.amount) : existing.amount;
    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json(
        { error: 'Amount must be greater than zero' },
        { status: 400 }
      );
    }

    const transaction_date =
      body.transaction_date !== undefined
        ? String(body.transaction_date).trim()
        : existing.transaction_date;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(transaction_date)) {
      return NextResponse.json(
        { error: 'Valid date (YYYY-MM-DD) is required' },
        { status: 400 }
      );
    }

    const description =
      body.description !== undefined
        ? body.description
          ? String(body.description).trim()
          : null
        : existing.description;
    const notes =
      body.notes !== undefined
        ? body.notes
          ? String(body.notes).trim()
          : null
        : existing.notes;
    const updated_at = new Date().toISOString();

    db.run(
      `UPDATE TRANSACTIONS
       SET transaction_type = ?, amount = ?, transaction_date = ?, description = ?, notes = ?, updated_at = ?
       WHERE transaction_id = ?`,
      [
        transaction_type,
        Number(amount.toFixed(2)),
        transaction_date,
        description,
        notes,
        updated_at,
        id,
      ]
    );
    persistDb(db);

    const updated = dbGet<Transaction>(
      db,
      'SELECT * FROM TRANSACTIONS WHERE transaction_id = ?',
      [id]
    );
    return NextResponse.json({ transaction: updated });
  } catch (err) {
    console.error('PATCH /api/transactions/[id] error:', err);
    return NextResponse.json(
      { error: 'Failed to update transaction' },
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

    const existing = dbGet<Transaction>(
      db,
      'SELECT * FROM TRANSACTIONS WHERE transaction_id = ?',
      [id]
    );
    if (!existing) {
      return NextResponse.json(
        { error: 'Transaction not found' },
        { status: 404 }
      );
    }

    db.run('DELETE FROM TRANSACTIONS WHERE transaction_id = ?', [id]);
    persistDb(db);

    return NextResponse.json({ deleted: true });
  } catch (err) {
    console.error('DELETE /api/transactions/[id] error:', err);
    return NextResponse.json(
      { error: 'Failed to delete transaction' },
      { status: 500 }
    );
  }
}
