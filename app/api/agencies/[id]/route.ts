import { NextResponse } from 'next/server';

import { getDb } from '@/src/db/client';
import { getAgencyOverview } from '@/src/modules/agencies';
import { jsonError } from '@/src/server/api-error';
import { requireDashboardApiSession } from '@/src/server/require-session';

type Params = { params: Promise<{ id: string }> };

/**
 * GET /api/agencies/[id] — agency + roster + team (API_ROUTES §6).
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
    return jsonError(400, 'validation_error', 'Agency id required.');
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
    const result = await getAgencyOverview({
      db,
      roles: session.roles,
      agencyId: id,
    });

    if (!result.ok) {
      if (result.code === 'not_found') {
        return jsonError(404, 'not_found', 'Agency not found.');
      }
      return jsonError(403, 'forbidden', 'You are not a member of this agency.');
    }

    return NextResponse.json(result.data);
  } catch {
    return jsonError(503, 'screening_unavailable', 'Agency unavailable.');
  }
}
