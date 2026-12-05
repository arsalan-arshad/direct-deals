import { NextResponse } from 'next/server';

import { getDb } from '@/src/db/client';
import {
  creatorProfilePatchSchema,
  updateCreatorProfile,
} from '@/src/modules/creators';
import { jsonError } from '@/src/server/api-error';
import { requireDashboardApiSession } from '@/src/server/require-session';

type Params = { params: Promise<{ id: string }> };

/**
 * PATCH /api/creators/[id]/profile — bio, photo URL, book-me-for, location.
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

  const { id } = await params;
  if (!id) {
    return jsonError(400, 'validation_error', 'Creator id required.');
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, 'validation_error', 'Request body must be JSON.');
  }

  const parsed = creatorProfilePatchSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(400, 'validation_error', 'Invalid profile payload.');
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
    const result = await updateCreatorProfile({
      db,
      roles: session.roles,
      creatorId: id,
      patch: parsed.data,
    });

    if (!result.ok) {
      if (result.code === 'not_found') {
        return jsonError(404, 'not_found', 'Creator not found.');
      }
      return jsonError(403, 'forbidden', 'You cannot edit this page.');
    }

    return NextResponse.json({ ok: true });
  } catch {
    return jsonError(503, 'screening_unavailable', 'Profile update unavailable.');
  }
}
