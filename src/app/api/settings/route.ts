import { NextResponse } from 'next/server';
import { getDb, dbAll, persistDb } from '@/lib/db';
import type { AppSettings } from '@/lib/types';

export async function GET() {
  try {
    const db = await getDb();
    const rows = dbAll<{ key: string; value: string }>(
      db,
      'SELECT key, value FROM SETTINGS'
    );
    const map = new Map(rows.map((r) => [r.key, r.value]));
    const settings: AppSettings = {
      theme: (map.get('theme') as AppSettings['theme']) ?? 'light',
      dateFormat:
        (map.get('dateFormat') as AppSettings['dateFormat']) ?? 'YYYY-MM-DD',
      numberFormat:
        (map.get('numberFormat') as AppSettings['numberFormat']) ?? 'en-US',
      defaultCurrency:
        (map.get('defaultCurrency') as AppSettings['defaultCurrency']) ?? 'QAR',
      qarToInrRate: map.get('qarToInrRate')
        ? Number(map.get('qarToInrRate')) || null
        : null,
    };
    return NextResponse.json({ settings });
  } catch (err) {
    console.error('GET /api/settings error:', err);
    return NextResponse.json(
      { error: 'Failed to load settings' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const db = await getDb();

    const allowedKeys: (keyof AppSettings)[] = [
      'theme',
      'dateFormat',
      'numberFormat',
      'defaultCurrency',
      'qarToInrRate',
    ];
    for (const key of allowedKeys) {
      if (body[key] !== undefined) {
        db.run('INSERT OR REPLACE INTO SETTINGS (key, value) VALUES (?, ?)', [
          key,
          String(body[key]),
        ]);
      }
    }
    persistDb(db);

    return NextResponse.json({ updated: true });
  } catch (err) {
    console.error('PATCH /api/settings error:', err);
    return NextResponse.json(
      { error: 'Failed to update settings' },
      { status: 500 }
    );
  }
}
