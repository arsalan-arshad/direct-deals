import { NextResponse } from 'next/server';

import { getDb } from '@/src/db/client';
import { removeAgencyMember } from '@/src/modules/agencies';
import { jsonError } from '@/src/server/api-error';
import { requireDashboardApiSession } from '@/src/server/require-session';

type Params = { params: Promise<{ id: string; userId: string }> };

/**
 * DELETE /api/agencies/[id]/members/[userId] — remove member (admin).
 */
export async function DELETE(_request: Request, { params }: Params) {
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

  const { id, userId } = await params;
  if (!id || !userId) {
    return jsonError(400, 'validation_error', 'Agency id and user id required.');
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
    const result = await removeAgencyMember({
      db,
      roles: session.roles,
      agencyId: id,
      userId,
    });

    if (!result.ok) {
      if (result.code === 'forbidden') {
        return jsonError(403, 'forbidden', 'Only agency admins can remove members.');
      }
      if (result.code === 'not_found') {
        return jsonError(404, 'not_found', 'Member not found.');
      }
      if (result.code === 'cannot_remove_self') {
        return jsonError(400, 'validation_error', 'You cannot remove yourself.');
      }
      if (result.code === 'last_admin') {
        return jsonError(
          409,
          'last_admin',
          'Cannot remove the last agency admin.',
        );
      }
      return jsonError(403, 'forbidden', 'Could not remove member.');
    }

    return NextResponse.json({ ok: true });
  } catch {
    return jsonError(503, 'screening_unavailable', 'Member removal unavailable.');
  }
}
