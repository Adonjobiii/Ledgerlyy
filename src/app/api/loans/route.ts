import { NextResponse } from 'next/server';
import { getDb, dbAll, dbGet, persistDb } from '@/lib/db';
import {
  calculateInstalmentDetails,
  calculateLoanSummary,
} from '@/lib/finance';
import type {
  Instalment,
  Loan,
  LoanWithDetails,
  Payment,
  Person,
} from '@/lib/types';

export async function GET(request: Request) {
  try {
    const db = await getDb();
    const { searchParams } = new URL(request.url);
    const personId = searchParams.get('personId');

    const loans = dbAll<Loan>(
      db,
      personId
        ? 'SELECT * FROM LOANS WHERE person_id = ? ORDER BY date_given DESC, created_at DESC'
        : 'SELECT * FROM LOANS ORDER BY date_given DESC, created_at DESC',
      personId ? [personId] : []
    );

    const instalments = dbAll<Instalment>(
      db,
      'SELECT * FROM INSTALMENTS ORDER BY instalment_number ASC'
    );
    const payments = dbAll<Payment>(
      db,
      'SELECT * FROM PAYMENTS ORDER BY payment_date DESC, created_at DESC'
    );

    const paymentsByInst = new Map<string, Payment[]>();
    for (const p of payments) {
      const list = paymentsByInst.get(p.instalment_id) ?? [];
      list.push(p);
      paymentsByInst.set(p.instalment_id, list);
    }

    const instsByLoan = new Map<string, Instalment[]>();
    for (const inst of instalments) {
      const list = instsByLoan.get(inst.loan_id) ?? [];
      list.push(inst);
      instsByLoan.set(inst.loan_id, list);
    }

    const todayStr = new Date().toISOString().slice(0, 10);

    const result: LoanWithDetails[] = loans.map((loan) => {
      const loanInsts = (instsByLoan.get(loan.loan_id) ?? []).map((inst) =>
        calculateInstalmentDetails(
          inst,
          paymentsByInst.get(inst.instalment_id) ?? [],
          todayStr
        )
      );
      return {
        ...loan,
        instalments: loanInsts,
        summary: calculateLoanSummary(loan.amount_given, loanInsts),
      };
    });

    return NextResponse.json({ loans: result });
  } catch (err) {
    console.error('GET /api/loans error:', err);
    return NextResponse.json(
      { error: 'Failed to load loans' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const person_id = String(body.person_id ?? '').trim();
    const amount_given = Number(body.amount_given);
    const date_given = String(body.date_given ?? '').trim();
    const notes = body.notes ? String(body.notes).trim() : null;
    const instalmentsInput: { scheduled_amount: number; scheduled_date: string }[] =
      Array.isArray(body.instalments) ? body.instalments : [];

    if (!person_id) {
      return NextResponse.json({ error: 'Person is required' }, { status: 400 });
    }
    if (!Number.isFinite(amount_given) || amount_given <= 0) {
      return NextResponse.json(
        { error: 'Amount given must be greater than zero' },
        { status: 400 }
      );
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date_given)) {
      return NextResponse.json(
        { error: 'Valid date given (YYYY-MM-DD) is required' },
        { status: 400 }
      );
    }

    for (const inst of instalmentsInput) {
      if (!Number.isFinite(Number(inst.scheduled_amount)) || Number(inst.scheduled_amount) < 0) {
        return NextResponse.json(
          { error: 'Instalment amount cannot be negative' },
          { status: 400 }
        );
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(inst.scheduled_date ?? ''))) {
        return NextResponse.json(
          { error: 'Each instalment must have a valid date (YYYY-MM-DD)' },
          { status: 400 }
        );
      }
    }

    const db = await getDb();
    const person = dbGet<Person>(
      db,
      'SELECT * FROM PEOPLE WHERE person_id = ?',
      [person_id]
    );
    if (!person) {
      return NextResponse.json({ error: 'Person not found' }, { status: 404 });
    }

    const now = new Date().toISOString();
    const loan_id = `loan_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const tx_id = `tx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    db.run('BEGIN TRANSACTION;');
    try {
      db.run(
        `INSERT INTO LOANS (loan_id, person_id, amount_given, date_given, currency_code, notes, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          loan_id,
          person_id,
          Number(amount_given.toFixed(2)),
          date_given,
          person.currency_code,
          notes,
          now,
          now,
        ]
      );

      // Also record in TRANSACTIONS for unified ledger compatibility
      db.run(
        `INSERT INTO TRANSACTIONS (transaction_id, person_id, transaction_type, amount, currency_code, transaction_date, description, notes, created_at, updated_at, is_sample)
         VALUES (?, ?, 'GIVEN', ?, ?, ?, ?, ?, ?, ?, 0)`,
        [
          tx_id,
          person_id,
          Number(amount_given.toFixed(2)),
          person.currency_code,
          date_given,
          'Loan disbursed',
          notes,
          now,
          now,
        ]
      );

      instalmentsInput.forEach((inst, idx) => {
        const instalment_id = `inst_${Date.now()}_${idx}_${Math.random()
          .toString(36)
          .slice(2, 6)}`;
        db.run(
          `INSERT INTO INSTALMENTS (instalment_id, loan_id, instalment_number, scheduled_amount, scheduled_date, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            instalment_id,
            loan_id,
            idx + 1,
            Number(Number(inst.scheduled_amount).toFixed(2)),
            inst.scheduled_date,
            now,
            now,
          ]
        );
      });

      db.run('COMMIT;');
    } catch (e) {
      db.run('ROLLBACK;');
      throw e;
    }

    persistDb(db);
    return NextResponse.json({ loan_id }, { status: 201 });
  } catch (err) {
    console.error('POST /api/loans error:', err);
    return NextResponse.json(
      { error: 'Failed to create loan' },
      { status: 500 }
    );
  }
}
