import { NextResponse } from 'next/server';

import { getDb } from '@/src/db/client';
import {
  patchAgencyCreatorLink,
  patchAgencyCreatorSchema,
} from '@/src/modules/agencies';
import { jsonError } from '@/src/server/api-error';
import { requireDashboardApiSession } from '@/src/server/require-session';

type Params = { params: Promise<{ id: string; creatorId: string }> };

/**
 * PATCH /api/agencies/[id]/creators/[creatorId] —
 * approval_mode / agency_can_edit / show_managed_by_badge / accept / end.
 */
export async function PATCH(request: Request, { params }: Params) {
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

  const { id, creatorId } = await params;
  if (!id || !creatorId) {
    return jsonError(400, 'validation_error', 'Agency id and creator id required.');
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, 'validation_error', 'Request body must be JSON.');
  }

  const parsed = patchAgencyCreatorSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(400, 'validation_error', 'Invalid roster patch payload.');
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
    const result = await patchAgencyCreatorLink({
      db,
      roles: session.roles,
      agencyId: id,
      creatorId,
      patch: parsed.data,
    });

    if (!result.ok) {
      if (result.code === 'forbidden') {
        return jsonError(403, 'forbidden', 'You cannot change this roster link.');
      }
      if (result.code === 'not_found') {
        return jsonError(404, 'not_found', 'Roster link not found.');
      }
      if (result.code === 'invalid_transition') {
        return jsonError(
          409,
          'invalid_transition',
          'That status change is not allowed.',
        );
      }
      if (result.code === 'active_elsewhere') {
        return jsonError(
          409,
          'active_elsewhere',
          'That creator already has an active agency.',
        );
      }
      return jsonError(403, 'forbidden', 'Could not update roster link.');
    }

    return NextResponse.json({ ok: true, status: result.status });
  } catch {
    return jsonError(503, 'screening_unavailable', 'Roster update unavailable.');
  }
}
