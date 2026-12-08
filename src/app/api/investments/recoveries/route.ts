import { NextResponse } from 'next/server';
import { getDb, dbGet, persistDb } from '@/lib/db';
import type { Investment, InvestmentRecovery } from '@/lib/types';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const investment_id = String(body.investment_id ?? '').trim();
    const amount_returned = Number(body.amount_returned);
    const return_date = String(body.return_date ?? '').trim();
    const notes = body.notes ? String(body.notes).trim() : null;

    if (!investment_id) {
      return NextResponse.json(
        { error: 'Investment ID is required' },
        { status: 400 }
      );
    }
    if (!Number.isFinite(amount_returned) || amount_returned <= 0) {
      return NextResponse.json(
        { error: 'Amount returned must be greater than zero' },
        { status: 400 }
      );
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(return_date)) {
      return NextResponse.json(
        { error: 'Valid return date (YYYY-MM-DD) is required' },
        { status: 400 }
      );
    }

    const db = await getDb();
    const inv = dbGet<Investment>(
      db,
      'SELECT * FROM INVESTMENTS WHERE investment_id = ?',
      [investment_id]
    );
    if (!inv) {
      return NextResponse.json(
        { error: 'Investment not found' },
        { status: 404 }
      );
    }

    const recovery_id = `rec_${Date.now()}_${Math.random()
      .toString(36)
      .slice(2, 7)}`;
    const now = new Date().toISOString();

    db.run(
      `INSERT INTO INVESTMENT_RECOVERIES (recovery_id, investment_id, amount_returned, return_date, currency_code, notes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        recovery_id,
        investment_id,
        Number(amount_returned.toFixed(2)),
        return_date,
        inv.currency_code,
        notes,
        now,
        now,
      ]
    );
    persistDb(db);

    return NextResponse.json({ recovery_id }, { status: 201 });
  } catch (err) {
    console.error('POST /api/investments/recoveries error:', err);
    return NextResponse.json(
      { error: 'Failed to record recovery' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const recovery_id = String(body.recovery_id ?? '').trim();
    const amount_returned = Number(body.amount_returned);
    const return_date = String(body.return_date ?? '').trim();
    const notes = body.notes ? String(body.notes).trim() : null;

    if (!recovery_id) {
      return NextResponse.json(
        { error: 'Recovery ID is required' },
        { status: 400 }
      );
    }
    if (!Number.isFinite(amount_returned) || amount_returned <= 0) {
      return NextResponse.json(
        { error: 'Amount returned must be greater than zero' },
        { status: 400 }
      );
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(return_date)) {
      return NextResponse.json(
        { error: 'Valid return date (YYYY-MM-DD) is required' },
        { status: 400 }
      );
    }

    const db = await getDb();
    const existing = dbGet<InvestmentRecovery>(
      db,
      'SELECT * FROM INVESTMENT_RECOVERIES WHERE recovery_id = ?',
      [recovery_id]
    );
    if (!existing) {
      return NextResponse.json(
        { error: 'Recovery record not found' },
        { status: 404 }
      );
    }

    db.run(
      `UPDATE INVESTMENT_RECOVERIES
       SET amount_returned = ?, return_date = ?, notes = ?, updated_at = ?
       WHERE recovery_id = ?`,
      [
        Number(amount_returned.toFixed(2)),
        return_date,
        notes,
        new Date().toISOString(),
        recovery_id,
      ]
    );
    persistDb(db);

    return NextResponse.json({ updated: true });
  } catch (err) {
    console.error('PATCH /api/investments/recoveries error:', err);
    return NextResponse.json(
      { error: 'Failed to update recovery' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const recovery_id = searchParams.get('id');
    if (!recovery_id) {
      return NextResponse.json(
        { error: 'Recovery ID is required' },
        { status: 400 }
      );
    }
    const db = await getDb();
    db.run('DELETE FROM INVESTMENT_RECOVERIES WHERE recovery_id = ?', [
      recovery_id,
    ]);
    persistDb(db);
    return NextResponse.json({ deleted: true });
  } catch (err) {
    console.error('DELETE /api/investments/recoveries error:', err);
    return NextResponse.json(
      { error: 'Failed to delete recovery' },
      { status: 500 }
    );
  }
}
