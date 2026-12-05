import { NextResponse } from 'next/server';

import { getDb } from '@/src/db/client';
import {
  deletePackage,
  packagePatchSchema,
  patchPackage,
} from '@/src/modules/creators';
import { jsonError } from '@/src/server/api-error';
import { requireDashboardApiSession } from '@/src/server/require-session';

type Params = { params: Promise<{ id: string; packageId: string }> };

/**
 * PATCH /api/creators/[id]/packages/[packageId]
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

  const { id, packageId } = await params;
  if (!id || !packageId) {
    return jsonError(400, 'validation_error', 'Creator and package id required.');
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, 'validation_error', 'Request body must be JSON.');
  }

  const parsed = packagePatchSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(400, 'validation_error', 'Invalid package payload.');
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
    const result = await patchPackage({
      db,
      roles: session.roles,
      creatorId: id,
      packageId,
      body: parsed.data,
    });

    if (!result.ok) {
      if (result.code === 'not_found') {
        return jsonError(404, 'not_found', 'Package not found.');
      }
      return jsonError(403, 'forbidden', 'You cannot edit this page.');
    }

    return NextResponse.json({ ok: true });
  } catch {
    return jsonError(
      503,
      'screening_unavailable',
      'Package update unavailable.',
    );
  }
}

/**
 * DELETE /api/creators/[id]/packages/[packageId]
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

  const { id, packageId } = await params;
  if (!id || !packageId) {
    return jsonError(400, 'validation_error', 'Creator and package id required.');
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
    const result = await deletePackage({
      db,
      roles: session.roles,
      creatorId: id,
      packageId,
    });

    if (!result.ok) {
      if (result.code === 'not_found') {
        return jsonError(404, 'not_found', 'Package not found.');
      }
      return jsonError(403, 'forbidden', 'You cannot edit this page.');
    }

    return NextResponse.json({ ok: true });
  } catch {
    return jsonError(
      503,
      'screening_unavailable',
      'Package delete unavailable.',
    );
  }
}
