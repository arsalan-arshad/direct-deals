import { NextResponse } from 'next/server';

import { getDb } from '@/src/db/client';
import { getCreatorEditor } from '@/src/modules/creators';
import { jsonError } from '@/src/server/api-error';
import { getEnv } from '@/src/server/env';
import { requireDashboardApiSession } from '@/src/server/require-session';

type Params = { params: Promise<{ id: string }> };

/**
 * GET /api/creators/[id] — editor payload (API_ROUTES §5).
 */
export async function GET(_request: Request, { params }: Params) {
  const session = await requireDashboardApiSession();
  if ('error' in session) {
    return jsonError(
      session.error === 'unauthenticated' ? 401 : 403,
      session.error,
      session.error === 'unauthenticated'
        ? 'Sign in required.'
        : 'No product access for this account.',
    );
  }

  const { id } = await params;
  if (!id) {
    return jsonError(400, 'validation_error', 'Creator id required.');
  }

  if (!process.env.DATABASE_URL) {
    return jsonError(503, 'screening_unavailable', 'Database is not configured.');
  }

  let db;
  try {
    db = getDb();
  } catch {
    return jsonError(503, 'screening_unavailable', 'Database is not configured.');
  }

  const env = getEnv();

  try {
    const result = await getCreatorEditor({
      db,
      roles: session.roles,
      creatorId: id,
      staleAfterDays: env.STATS_STALE_AFTER_DAYS,
    });

    if (!result.ok) {
      if (result.code === 'not_found') {
        return jsonError(404, 'not_found', 'Creator not found.');
      }
      if (result.code === 'unavailable') {
        return jsonError(
          503,
          'schema_unavailable',
          'Editor unavailable — database schema may be out of date.',
        );
      }
      return jsonError(403, 'forbidden', 'You cannot edit this page.');
    }

    return NextResponse.json(result.data);
  } catch {
    return jsonError(503, 'screening_unavailable', 'Editor unavailable.');
  }
}
