import { NextResponse } from 'next/server';
import { getDb, dbAll, persistDb } from '@/lib/db';
import { calculateAccountSummary } from '@/lib/finance';
import type { Person, PersonWithSummary, Transaction } from '@/lib/types';

export async function GET(request: Request) {
  try {
    const db = await getDb();
    const { searchParams } = new URL(request.url);
    const includeArchived = searchParams.get('includeArchived') === 'true';

    const people = dbAll<Person>(
      db,
      includeArchived
        ? 'SELECT * FROM PEOPLE ORDER BY full_name ASC'
        : "SELECT * FROM PEOPLE WHERE status = 'ACTIVE' ORDER BY full_name ASC"
    );

    const transactions = dbAll<Transaction>(
      db,
      'SELECT * FROM TRANSACTIONS ORDER BY transaction_date DESC, created_at DESC'
    );

    const txByPerson = new Map<string, Transaction[]>();
    for (const tx of transactions) {
      const list = txByPerson.get(tx.person_id) ?? [];
      list.push(tx);
      txByPerson.set(tx.person_id, list);
    }

    const result: PersonWithSummary[] = people.map((p) => {
      const pTxs = txByPerson.get(p.person_id) ?? [];
      return {
        ...p,
        summary: calculateAccountSummary(pTxs),
        transactionCount: pTxs.length,
      };
    });

    return NextResponse.json({ people: result });
  } catch (err) {
    console.error('GET /api/people error:', err);
    return NextResponse.json(
      { error: 'Failed to load people' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const full_name = String(body.full_name ?? '').trim();
    const phone_number = String(body.phone_number ?? '').trim();
    const address = body.address ? String(body.address).trim() : null;
    const currency_code = body.currency_code;
    const notes = body.notes ? String(body.notes).trim() : null;

    if (!full_name) {
      return NextResponse.json(
        { error: 'Full name is required' },
        { status: 400 }
      );
    }
    if (!phone_number) {
      return NextResponse.json(
        { error: 'Phone number is required' },
        { status: 400 }
      );
    }
    if (currency_code !== 'QAR' && currency_code !== 'INR') {
      return NextResponse.json(
        { error: 'Currency must be QAR or INR' },
        { status: 400 }
      );
    }

    const db = await getDb();
    const person_id = `per_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const created_at = new Date().toISOString();

    db.run(
      `INSERT INTO PEOPLE (person_id, full_name, phone_number, address, currency_code, created_at, notes, status, is_sample)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'ACTIVE', 0)`,
      [person_id, full_name, phone_number, address, currency_code, created_at, notes]
    );
    persistDb(db);

    const person: PersonWithSummary = {
      person_id,
      full_name,
      phone_number,
      address,
      currency_code,
      created_at,
      notes,
      status: 'ACTIVE',
      is_sample: 0,
      summary: calculateAccountSummary([]),
      transactionCount: 0,
    };

    return NextResponse.json({ person }, { status: 201 });
  } catch (err) {
    console.error('POST /api/people error:', err);
    return NextResponse.json(
      { error: 'Failed to create person' },
      { status: 500 }
    );
  }
}
