import { NextResponse } from 'next/server';

import { getDb } from '@/src/db/client';
import {
  createCreatorPhotoUploadUrl,
  photoUploadRequestSchema,
} from '@/src/modules/creators/photo-upload';
import { jsonError } from '@/src/server/api-error';
import { getEnv } from '@/src/server/env';
import { requireDashboardApiSession } from '@/src/server/require-session';

type Params = { params: Promise<{ id: string }> };

/**
 * POST /api/creators/[id]/photo-upload — mint R2 signed PUT URL (jpg/png/webp ≤ 2MB).
 */
export async function POST(request: Request, { params }: Params) {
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

  const parsed = photoUploadRequestSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      400,
      'validation_error',
      'Photo must be JPEG, PNG, or WebP up to 2 MB.',
    );
  }

  const env = getEnv();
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
    const result = await createCreatorPhotoUploadUrl({
      db,
      roles: session.roles,
      creatorId: id,
      contentType: parsed.data.contentType,
      contentLength: parsed.data.contentLength,
      r2: {
        accountId: env.R2_ACCOUNT_ID,
        accessKeyId: env.R2_ACCESS_KEY_ID,
        secretAccessKey: env.R2_SECRET_ACCESS_KEY,
        bucket: env.R2_BUCKET,
        publicBaseUrl: env.R2_PUBLIC_BASE_URL,
      },
    });

    if (!result.ok) {
      if (result.code === 'not_configured') {
        return jsonError(503, 'not_configured', result.message);
      }
      if (result.code === 'not_found') {
        return jsonError(404, 'not_found', result.message);
      }
      if (result.code === 'forbidden') {
        return jsonError(403, 'forbidden', result.message);
      }
      return jsonError(400, 'validation_error', result.message);
    }

    return NextResponse.json({
      ok: true,
      uploadUrl: result.uploadUrl,
      publicUrl: result.publicUrl,
      headers: result.headers,
      expiresInSeconds: result.expiresInSeconds,
    });
  } catch {
    return jsonError(503, 'not_configured', 'Photo upload unavailable.');
  }
}
