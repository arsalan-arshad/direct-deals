import { NextResponse } from 'next/server';

import { getDb } from '@/src/db/client';
import { getDashboardBriefDetail } from '@/src/modules/briefs';
import { jsonError } from '@/src/server/api-error';
import { requireDashboardApiSession } from '@/src/server/require-session';

type Params = { params: Promise<{ id: string }> };

/**
 * GET /api/dashboard/briefs/[id] — detail; contacts only after Accept.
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
    return jsonError(400, 'validation_error', 'Brief id required.');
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
    const result = await getDashboardBriefDetail({
      db,
      roles: session.roles,
      briefId: id,
    });
    if (!result.ok) {
      if (result.code === 'forbidden') {
        return jsonError(403, 'forbidden', 'Not allowed to view this brief.');
      }
      return jsonError(404, 'not_found', 'Brief not found.');
    }
    return NextResponse.json({ brief: result.brief });
  } catch {
    return jsonError(503, 'screening_unavailable', 'Brief detail unavailable.');
  }
}
