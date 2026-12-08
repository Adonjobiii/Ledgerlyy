import { NextResponse } from 'next/server';
import { getDb, dbGet, dbAll, persistDb } from '@/lib/db';
import {
  calculateInvestmentSummary,
  computeInvestmentStatus,
} from '@/lib/finance';
import type {
  Investment,
  InvestmentLoss,
  InvestmentRecovery,
} from '@/lib/types';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const db = await getDb();

    const inv = dbGet<Investment>(
      db,
      'SELECT * FROM INVESTMENTS WHERE investment_id = ?',
      [id]
    );
    if (!inv) {
      return NextResponse.json(
        { error: 'Investment not found' },
        { status: 404 }
      );
    }

    const recoveries = dbAll<InvestmentRecovery>(
      db,
      'SELECT * FROM INVESTMENT_RECOVERIES WHERE investment_id = ? ORDER BY return_date DESC, created_at DESC',
      [id]
    );
    const losses = dbAll<InvestmentLoss>(
      db,
      'SELECT * FROM INVESTMENT_LOSSES WHERE investment_id = ? ORDER BY loss_date DESC, created_at DESC',
      [id]
    );

    const summary = calculateInvestmentSummary([inv], recoveries, losses);
    const computedStatus = computeInvestmentStatus(
      inv.original_amount,
      summary.totalReturned,
      summary.realisedLoss
    );

    return NextResponse.json({
      investment: {
        ...inv,
        status: computedStatus,
        recoveries,
        losses,
        summary,
      },
    });
  } catch (err) {
    console.error('GET /api/investments/[id] error:', err);
    return NextResponse.json(
      { error: 'Failed to load investment' },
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

    const existing = dbGet<Investment>(
      db,
      'SELECT * FROM INVESTMENTS WHERE investment_id = ?',
      [id]
    );
    if (!existing) {
      return NextResponse.json(
        { error: 'Investment not found' },
        { status: 404 }
      );
    }

    db.run('DELETE FROM INVESTMENTS WHERE investment_id = ?', [id]);
    persistDb(db);
    return NextResponse.json({ deleted: true });
  } catch (err) {
    console.error('DELETE /api/investments/[id] error:', err);
    return NextResponse.json(
      { error: 'Failed to delete investment' },
      { status: 500 }
    );
  }
}
