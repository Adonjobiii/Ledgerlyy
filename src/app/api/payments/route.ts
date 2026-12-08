import { NextResponse } from 'next/server';
import { getDb, dbAll, dbGet, persistDb } from '@/lib/db';
import { toMinorUnits } from '@/lib/finance';
import type { Instalment, Loan, Payment } from '@/lib/types';

export async function GET(request: Request) {
  try {
    const db = await getDb();
    const { searchParams } = new URL(request.url);
    const personId = searchParams.get('personId');
    const instalmentId = searchParams.get('instalmentId');

    let sql = `
      SELECT py.*, p.full_name as person_name
      FROM PAYMENTS py
      JOIN PEOPLE p ON py.person_id = p.person_id
      WHERE 1=1
    `;
    const params: string[] = [];
    if (personId) {
      sql += ' AND py.person_id = ?';
      params.push(personId);
    }
    if (instalmentId) {
      sql += ' AND py.instalment_id = ?';
      params.push(instalmentId);
    }
    sql += ' ORDER BY py.payment_date DESC, py.created_at DESC';

    const payments = dbAll<Payment & { person_name: string }>(db, sql, params);
    return NextResponse.json({ payments });
  } catch (err) {
    console.error('GET /api/payments error:', err);
    return NextResponse.json(
      { error: 'Failed to load payments' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const instalment_id = String(body.instalment_id ?? '').trim();
    const amount_received = Number(body.amount_received);
    const payment_date = String(body.payment_date ?? '').trim();
    const notes = body.notes ? String(body.notes).trim() : null;
    const confirmExcess = body.confirmExcess === true;

    if (!instalment_id) {
      return NextResponse.json(
        { error: 'Instalment is required' },
        { status: 400 }
      );
    }
    if (!Number.isFinite(amount_received) || amount_received <= 0) {
      return NextResponse.json(
        { error: 'Amount received must be greater than zero' },
        { status: 400 }
      );
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(payment_date)) {
      return NextResponse.json(
        { error: 'Valid payment date (YYYY-MM-DD) is required' },
        { status: 400 }
      );
    }

    const db = await getDb();
    const inst = dbGet<Instalment>(
      db,
      'SELECT * FROM INSTALMENTS WHERE instalment_id = ?',
      [instalment_id]
    );
    if (!inst) {
      return NextResponse.json(
        { error: 'Instalment not found' },
        { status: 404 }
      );
    }

    const loan = dbGet<Loan>(db, 'SELECT * FROM LOANS WHERE loan_id = ?', [
      inst.loan_id,
    ]);
    if (!loan) {
      return NextResponse.json({ error: 'Loan not found' }, { status: 404 });
    }

    const existingPayments = dbAll<Payment>(
      db,
      'SELECT * FROM PAYMENTS WHERE instalment_id = ?',
      [instalment_id]
    );
    let alreadyReceivedMinor = 0;
    for (const p of existingPayments) {
      alreadyReceivedMinor += toMinorUnits(p.amount_received);
    }
    const remainingMinor = Math.max(
      toMinorUnits(inst.scheduled_amount) - alreadyReceivedMinor,
      0
    );

    if (toMinorUnits(amount_received) > remainingMinor && !confirmExcess) {
      return NextResponse.json(
        {
          error: 'EXCESS_PAYMENT_REQUIRED',
          message: `Amount exceeds remaining scheduled amount (${(
            remainingMinor / 100
          ).toFixed(2)} ${loan.currency_code}). Confirm to record as excess payment.`,
          remainingAmount: remainingMinor / 100,
        },
        { status: 409 }
      );
    }

    const now = new Date().toISOString();
    const payment_id = `pay_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const tx_id = `tx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    db.run('BEGIN TRANSACTION;');
    try {
      db.run(
        `INSERT INTO PAYMENTS (payment_id, instalment_id, loan_id, person_id, amount_received, payment_date, currency_code, notes, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          payment_id,
          instalment_id,
          loan.loan_id,
          loan.person_id,
          Number(amount_received.toFixed(2)),
          payment_date,
          loan.currency_code,
          notes,
          now,
          now,
        ]
      );

      db.run(
        `INSERT INTO TRANSACTIONS (transaction_id, person_id, transaction_type, amount, currency_code, transaction_date, description, notes, created_at, updated_at, is_sample)
         VALUES (?, ?, 'RECEIVED', ?, ?, ?, ?, ?, ?, ?, 0)`,
        [
          tx_id,
          loan.person_id,
          Number(amount_received.toFixed(2)),
          loan.currency_code,
          payment_date,
          `Instalment #${inst.instalment_number} payment`,
          notes,
          now,
          now,
        ]
      );

      db.run('COMMIT;');
    } catch (e) {
      db.run('ROLLBACK;');
      throw e;
    }

    persistDb(db);
    return NextResponse.json({ payment_id }, { status: 201 });
  } catch (err) {
    console.error('POST /api/payments error:', err);
    return NextResponse.json(
      { error: 'Failed to record payment' },
      { status: 500 }
    );
  }
}
