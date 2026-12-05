import { NextResponse } from 'next/server';

import { getDb } from '@/src/db/client';
import {
  briefsListQuerySchema,
  listDashboardBriefs,
  listFilterCreators,
} from '@/src/modules/briefs';
import { jsonError } from '@/src/server/api-error';
import { requireDashboardApiSession } from '@/src/server/require-session';

/**
 * GET /api/dashboard/briefs — list briefs the session may see (API_ROUTES §4).
 */
export async function GET(request: Request) {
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

  const url = new URL(request.url);
  const parsed = briefsListQuerySchema.safeParse({
    status: url.searchParams.get('status') ?? undefined,
    creatorId: url.searchParams.get('creatorId') ?? undefined,
    sort: url.searchParams.get('sort') ?? undefined,
  });
  if (!parsed.success) {
    return jsonError(400, 'validation_error', 'Invalid list query.');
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

  try {
    const [list, creators] = await Promise.all([
      listDashboardBriefs({ db, roles: session.roles, query: parsed.data }),
      listFilterCreators({ db, roles: session.roles }),
    ]);

    if (!list.ok) {
      return jsonError(403, 'forbidden', 'Not allowed to view these briefs.');
    }

    return NextResponse.json({
      items: list.items,
      showCreatorFilter: list.showCreatorFilter,
      creators,
    });
  } catch {
    return jsonError(503, 'screening_unavailable', 'Briefs list unavailable.');
  }
}
