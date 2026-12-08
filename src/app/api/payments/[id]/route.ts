import { NextResponse } from 'next/server';
import { getDb, dbGet, persistDb } from '@/lib/db';
import type { Payment } from '@/lib/types';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const db = await getDb();

    const existing = dbGet<Payment>(
      db,
      'SELECT * FROM PAYMENTS WHERE payment_id = ?',
      [id]
    );
    if (!existing) {
      return NextResponse.json({ error: 'Payment not found' }, { status: 404 });
    }

    const amount_received =
      body.amount_received !== undefined
        ? Number(body.amount_received)
        : existing.amount_received;
    if (!Number.isFinite(amount_received) || amount_received <= 0) {
      return NextResponse.json(
        { error: 'Amount received must be greater than zero' },
        { status: 400 }
      );
    }

    const payment_date =
      body.payment_date !== undefined
        ? String(body.payment_date).trim()
        : existing.payment_date;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(payment_date)) {
      return NextResponse.json(
        { error: 'Valid payment date (YYYY-MM-DD) is required' },
        { status: 400 }
      );
    }

    const notes =
      body.notes !== undefined
        ? body.notes
          ? String(body.notes).trim()
          : null
        : existing.notes;
    const updated_at = new Date().toISOString();

    db.run(
      `UPDATE PAYMENTS
       SET amount_received = ?, payment_date = ?, notes = ?, updated_at = ?
       WHERE payment_id = ?`,
      [
        Number(amount_received.toFixed(2)),
        payment_date,
        notes,
        updated_at,
        id,
      ]
    );
    persistDb(db);

    return NextResponse.json({ updated: true });
  } catch (err) {
    console.error('PATCH /api/payments/[id] error:', err);
    return NextResponse.json(
      { error: 'Failed to update payment' },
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

    const existing = dbGet<Payment>(
      db,
      'SELECT * FROM PAYMENTS WHERE payment_id = ?',
      [id]
    );
    if (!existing) {
      return NextResponse.json({ error: 'Payment not found' }, { status: 404 });
    }

    db.run('DELETE FROM PAYMENTS WHERE payment_id = ?', [id]);
    persistDb(db);

    return NextResponse.json({ deleted: true });
  } catch (err) {
    console.error('DELETE /api/payments/[id] error:', err);
    return NextResponse.json(
      { error: 'Failed to delete payment' },
      { status: 500 }
    );
  }
}
