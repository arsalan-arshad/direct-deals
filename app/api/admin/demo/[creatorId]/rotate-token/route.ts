import { NextResponse } from 'next/server';
import { z } from 'zod';

import { getDb } from '@/src/db/client';
import { rotateDemoToken } from '@/src/modules/demo';
import { requirePlatformAdmin } from '@/src/server/admin-auth';
import { jsonError } from '@/src/server/api-error';

type RouteContext = { params: Promise<{ creatorId: string }> };

const creatorIdSchema = z.string().uuid();

/**
 * POST /api/admin/demo/[creatorId]/rotate-token
 * Platform admin: ADMIN_TOKEN bearer or Auth.js session with is_platform_admin.
 * Returns the new raw token once.
 */
export async function POST(request: Request, context: RouteContext) {
  const auth = await requirePlatformAdmin(request);
  if (!auth.ok) {
    return jsonError(
      auth.code === 'forbidden' ? 403 : 401,
      auth.code,
      auth.message,
    );
  }

  const { creatorId: rawId } = await context.params;
  const idParsed = creatorIdSchema.safeParse(rawId);
  if (!idParsed.success) {
    return jsonError(400, 'validation_error', 'creatorId must be a UUID.');
  }

  if (!process.env.DATABASE_URL) {
    return jsonError(503, 'screening_unavailable', 'Database is not configured.');
  }

  const result = await rotateDemoToken(getDb(), idParsed.data, {
    userId: auth.productUserId,
  });
  if (!result.ok) {
    if (result.code === 'not_found') {
      return jsonError(404, 'not_found', 'Creator not found.');
    }
    return jsonError(400, 'validation_error', 'Creator is not a demo_private page.');
  }

  const appUrl = (process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000').replace(
    /\/$/,
    '',
  );

  return NextResponse.json({
    creatorId: result.creatorId,
    handle: result.handle,
    token: result.rawToken,
    demoUrl: `${appUrl}/demo/${result.handle}?t=${result.rawToken}`,
  });
}
