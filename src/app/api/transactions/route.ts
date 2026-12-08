import { NextResponse } from 'next/server';
import { getDb, dbAll, dbGet, persistDb } from '@/lib/db';
import type { Person, Transaction } from '@/lib/types';

export async function GET(request: Request) {
  try {
    const db = await getDb();
    const { searchParams } = new URL(request.url);
    const personId = searchParams.get('personId');
    const currency = searchParams.get('currency');
    const limit = Number(searchParams.get('limit') ?? 0);

    let sql = `
      SELECT t.*, p.full_name as person_name
      FROM TRANSACTIONS t
      JOIN PEOPLE p ON t.person_id = p.person_id
      WHERE 1=1
    `;
    const params: (string | number)[] = [];

    if (personId) {
      sql += ' AND t.person_id = ?';
      params.push(personId);
    }
    if (currency === 'QAR' || currency === 'INR') {
      sql += ' AND t.currency_code = ?';
      params.push(currency);
    }

    sql += ' ORDER BY t.transaction_date DESC, t.created_at DESC';

    if (limit > 0) {
      sql += ' LIMIT ?';
      params.push(limit);
    }

    const transactions = dbAll<Transaction & { person_name: string }>(
      db,
      sql,
      params
    );

    return NextResponse.json({ transactions });
  } catch (err) {
    console.error('GET /api/transactions error:', err);
    return NextResponse.json(
      { error: 'Failed to load transactions' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const person_id = String(body.person_id ?? '').trim();
    const transaction_type = body.transaction_type;
    const amount = Number(body.amount);
    const transaction_date = String(body.transaction_date ?? '').trim();
    const description = body.description
      ? String(body.description).trim()
      : null;
    const notes = body.notes ? String(body.notes).trim() : null;

    if (!person_id) {
      return NextResponse.json(
        { error: 'Person is required' },
        { status: 400 }
      );
    }
    if (transaction_type !== 'GIVEN' && transaction_type !== 'RECEIVED') {
      return NextResponse.json(
        { error: 'Transaction type must be GIVEN or RECEIVED' },
        { status: 400 }
      );
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json(
        { error: 'Amount must be greater than zero' },
        { status: 400 }
      );
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(transaction_date)) {
      return NextResponse.json(
        { error: 'Valid date (YYYY-MM-DD) is required' },
        { status: 400 }
      );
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

    const transaction_id = `tx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const now = new Date().toISOString();

    db.run(
      `INSERT INTO TRANSACTIONS (transaction_id, person_id, transaction_type, amount, currency_code, transaction_date, description, notes, created_at, updated_at, is_sample)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
      [
        transaction_id,
        person_id,
        transaction_type,
        Number(amount.toFixed(2)),
        person.currency_code,
        transaction_date,
        description,
        notes,
        now,
        now,
      ]
    );
    persistDb(db);

    const transaction: Transaction = {
      transaction_id,
      person_id,
      transaction_type,
      amount: Number(amount.toFixed(2)),
      currency_code: person.currency_code,
      transaction_date,
      description,
      notes,
      created_at: now,
      updated_at: now,
      is_sample: 0,
    };

    return NextResponse.json({ transaction }, { status: 201 });
  } catch (err) {
    console.error('POST /api/transactions error:', err);
    return NextResponse.json(
      { error: 'Failed to create transaction' },
      { status: 500 }
    );
  }
}
