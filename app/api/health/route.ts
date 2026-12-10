import { sql } from 'drizzle-orm';
import { NextResponse } from 'next/server';

import { getDb } from '@/src/db/client';

function rowsFromExecute(result: unknown): unknown[] {
  if (Array.isArray(result)) return result;
  if (result && typeof result === 'object' && 'rows' in result) {
    const rows = (result as { rows?: unknown }).rows;
    if (Array.isArray(rows)) return rows;
  }
  return [];
}

/**
 * Liveness + schema readiness.
 * Fails (503) when `creators.currency` is missing so Railway health / ops
 * catch unapplied migrations before public pages throw.
 */
export async function GET() {
  if (!process.env.DATABASE_URL) {
    return NextResponse.json(
      { ok: false, error: { code: 'database_unconfigured' } },
      { status: 503 },
    );
  }

  try {
    const db = getDb();
    const result = await db.execute(sql`
      select 1 as ok
      from information_schema.columns
      where table_schema = 'public'
        and table_name = 'creators'
        and column_name = 'currency'
      limit 1
    `);

    if (rowsFromExecute(result).length === 0) {
      console.warn('[health] creators_currency_missing');
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: 'schema_unavailable',
            message: 'creators.currency column missing — run pnpm db:migrate',
          },
        },
        { status: 503 },
      );
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.warn('[health] schema_check_failed', {
      code:
        error && typeof error === 'object' && 'code' in error
          ? String((error as { code: unknown }).code)
          : 'unknown',
    });
    return NextResponse.json(
      { ok: false, error: { code: 'health_check_failed' } },
      { status: 503 },
    );
  }
}
