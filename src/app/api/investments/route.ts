import { NextResponse } from 'next/server';
import { getDb, dbAll, persistDb } from '@/lib/db';
import {
  calculateInvestmentSummary,
  computeInvestmentStatus,
} from '@/lib/finance';
import type {
  Investment,
  InvestmentLoss,
  InvestmentRecovery,
  InvestmentWithDetails,
} from '@/lib/types';

export async function GET() {
  try {
    const db = await getDb();
    const investments = dbAll<Investment>(
      db,
      'SELECT * FROM INVESTMENTS ORDER BY investment_date DESC, created_at DESC'
    );
    const recoveries = dbAll<InvestmentRecovery>(
      db,
      'SELECT * FROM INVESTMENT_RECOVERIES ORDER BY return_date DESC, created_at DESC'
    );
    const losses = dbAll<InvestmentLoss>(
      db,
      'SELECT * FROM INVESTMENT_LOSSES ORDER BY loss_date DESC, created_at DESC'
    );

    const recByInv = new Map<string, InvestmentRecovery[]>();
    for (const r of recoveries) {
      const list = recByInv.get(r.investment_id) ?? [];
      list.push(r);
      recByInv.set(r.investment_id, list);
    }

    const lossByInv = new Map<string, InvestmentLoss[]>();
    for (const l of losses) {
      const list = lossByInv.get(l.investment_id) ?? [];
      list.push(l);
      lossByInv.set(l.investment_id, list);
    }

    const result: InvestmentWithDetails[] = investments.map((inv) => {
      const invRecs = recByInv.get(inv.investment_id) ?? [];
      const invLosses = lossByInv.get(inv.investment_id) ?? [];
      const summary = calculateInvestmentSummary([inv], invRecs, invLosses);
      const computedStatus = computeInvestmentStatus(
        inv.original_amount,
        summary.totalReturned,
        summary.realisedLoss
      );
      return {
        ...inv,
        status: computedStatus,
        recoveries: invRecs,
        losses: invLosses,
        summary,
      };
    });

    return NextResponse.json({ investments: result });
  } catch (err) {
    console.error('GET /api/investments error:', err);
    return NextResponse.json(
      { error: 'Failed to load investments' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const investment_name = String(body.investment_name ?? '').trim();
    const phone_number = body.phone_number
      ? String(body.phone_number).trim()
      : null;
    const description = body.description
      ? String(body.description).trim()
      : null;
    const original_amount = Number(body.original_amount);
    const currency_code = body.currency_code;
    const investment_date = String(body.investment_date ?? '').trim();
    const notes = body.notes ? String(body.notes).trim() : null;

    if (!investment_name) {
      return NextResponse.json(
        { error: 'Investment / Person name is required' },
        { status: 400 }
      );
    }
    if (!Number.isFinite(original_amount) || original_amount <= 0) {
      return NextResponse.json(
        { error: 'Amount invested must be greater than zero' },
        { status: 400 }
      );
    }
    if (currency_code !== 'QAR' && currency_code !== 'INR') {
      return NextResponse.json(
        { error: 'Currency must be QAR or INR' },
        { status: 400 }
      );
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(investment_date)) {
      return NextResponse.json(
        { error: 'Valid investment date (YYYY-MM-DD) is required' },
        { status: 400 }
      );
    }

    const db = await getDb();
    const investment_id = `inv_${Date.now()}_${Math.random()
      .toString(36)
      .slice(2, 7)}`;
    const now = new Date().toISOString();

    db.run(
      `INSERT INTO INVESTMENTS (investment_id, investment_name, phone_number, description, original_amount, currency_code, investment_date, notes, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE', ?, ?)`,
      [
        investment_id,
        investment_name,
        phone_number,
        description,
        Number(original_amount.toFixed(2)),
        currency_code,
        investment_date,
        notes,
        now,
        now,
      ]
    );
    persistDb(db);

    return NextResponse.json({ investment_id }, { status: 201 });
  } catch (err) {
    console.error('POST /api/investments error:', err);
    return NextResponse.json(
      { error: 'Failed to create investment' },
      { status: 500 }
    );
  }
}
