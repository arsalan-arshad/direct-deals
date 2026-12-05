import { NextResponse } from 'next/server';
import { z } from 'zod';

import { getDb } from '@/src/db/client';
import { recordConsentInputSchema, recordCreatorConsent } from '@/src/modules/demo';
import { requirePlatformAdmin } from '@/src/server/admin-auth';
import { jsonError } from '@/src/server/api-error';

type RouteContext = { params: Promise<{ creatorId: string }> };

const creatorIdSchema = z.string().uuid();

/**
 * POST /api/admin/demo/[creatorId]/consent
 * Platform admin: ADMIN_TOKEN bearer or Auth.js session with is_platform_admin.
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

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, 'validation_error', 'Request body must be JSON.');
  }

  const parsed = recordConsentInputSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(400, 'validation_error', 'Invalid consent payload.');
  }

  if (!process.env.DATABASE_URL) {
    return jsonError(503, 'screening_unavailable', 'Database is not configured.');
  }

  const result = await recordCreatorConsent(getDb(), idParsed.data, parsed.data, {
    userId: auth.productUserId,
  });

  if (!result.ok) {
    if (result.code === 'not_found') {
      return jsonError(404, 'not_found', 'Creator not found.');
    }
    return jsonError(400, 'validation_error', result.message);
  }

  return NextResponse.json({
    creatorId: result.creatorId,
    handle: result.handle,
    consentStatus: result.consentStatus,
  });
}
