import { NextResponse } from 'next/server';
import { getDb, dbGet, dbAll, persistDb } from '@/lib/db';
import { toMinorUnits } from '@/lib/finance';
import type {
  Investment,
  InvestmentLoss,
  InvestmentRecovery,
} from '@/lib/types';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const investment_id = String(body.investment_id ?? '').trim();
    const amount_declared_lost = Number(body.amount_declared_lost);
    const loss_date = String(body.loss_date ?? '').trim();
    const reason = body.reason ? String(body.reason).trim() : null;

    if (!investment_id) {
      return NextResponse.json(
        { error: 'Investment ID is required' },
        { status: 400 }
      );
    }
    if (!Number.isFinite(amount_declared_lost) || amount_declared_lost <= 0) {
      return NextResponse.json(
        { error: 'Loss amount must be greater than zero' },
        { status: 400 }
      );
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(loss_date)) {
      return NextResponse.json(
        { error: 'Valid loss date (YYYY-MM-DD) is required' },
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

    const recs = dbAll<InvestmentRecovery>(
      db,
      'SELECT * FROM INVESTMENT_RECOVERIES WHERE investment_id = ?',
      [investment_id]
    );
    const losses = dbAll<InvestmentLoss>(
      db,
      'SELECT * FROM INVESTMENT_LOSSES WHERE investment_id = ?',
      [investment_id]
    );

    let retMinor = 0;
    for (const r of recs) retMinor += toMinorUnits(r.amount_returned);
    let lossMinor = 0;
    for (const l of losses) lossMinor += toMinorUnits(l.amount_declared_lost);

    const remainingMinor = Math.max(
      toMinorUnits(inv.original_amount) - retMinor - lossMinor,
      0
    );

    if (toMinorUnits(amount_declared_lost) > remainingMinor) {
      return NextResponse.json(
        {
          error: `Declared loss cannot exceed remaining outstanding amount (${(
            remainingMinor / 100
          ).toFixed(2)} ${inv.currency_code}).`,
        },
        { status: 400 }
      );
    }

    const loss_id = `loss_${Date.now()}_${Math.random()
      .toString(36)
      .slice(2, 7)}`;
    const now = new Date().toISOString();

    db.run(
      `INSERT INTO INVESTMENT_LOSSES (loss_id, investment_id, amount_declared_lost, loss_date, reason, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        loss_id,
        investment_id,
        Number(amount_declared_lost.toFixed(2)),
        loss_date,
        reason,
        now,
      ]
    );
    persistDb(db);

    return NextResponse.json({ loss_id }, { status: 201 });
  } catch (err) {
    console.error('POST /api/investments/losses error:', err);
    return NextResponse.json(
      { error: 'Failed to declare loss' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const loss_id = searchParams.get('id');
    if (!loss_id) {
      return NextResponse.json(
        { error: 'Loss ID is required' },
        { status: 400 }
      );
    }
    const db = await getDb();
    db.run('DELETE FROM INVESTMENT_LOSSES WHERE loss_id = ?', [loss_id]);
    persistDb(db);
    return NextResponse.json({ deleted: true });
  } catch (err) {
    console.error('DELETE /api/investments/losses error:', err);
    return NextResponse.json(
      { error: 'Failed to delete loss record' },
      { status: 500 }
    );
  }
}
