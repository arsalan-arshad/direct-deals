import { NextResponse } from 'next/server';

import { getDb } from '@/src/db/client';
import { briefNoteSchema, updateBriefInternalNote } from '@/src/modules/briefs';
import { jsonError } from '@/src/server/api-error';
import { requireDashboardApiSession } from '@/src/server/require-session';

type Params = { params: Promise<{ id: string }> };

/**
 * PATCH /api/dashboard/briefs/[id]/note — internal note (creator/agency only).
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
    return jsonError(400, 'validation_error', 'Brief id required.');
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, 'validation_error', 'Request body must be JSON.');
  }

  const parsed = briefNoteSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(400, 'validation_error', 'Invalid note payload.');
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
    const result = await updateBriefInternalNote({
      db,
      roles: session.roles,
      briefId: id,
      note: parsed.data,
    });
    if (!result.ok) {
      if (result.code === 'forbidden') {
        return jsonError(403, 'forbidden', 'Not allowed to edit this note.');
      }
      return jsonError(404, 'not_found', 'Brief not found.');
    }
    return NextResponse.json({ ok: true });
  } catch {
    return jsonError(503, 'screening_unavailable', 'Note update unavailable.');
  }
}
