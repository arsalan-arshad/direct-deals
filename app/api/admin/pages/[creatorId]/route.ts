/**
 * POST /api/admin/pages/[creatorId] — moderate page (session admin or ADMIN_TOKEN).
 */
import { z } from 'zod';

import { getDb } from '@/src/db/client';
import { adminPageActionSchema, moderateCreatorPage } from '@/src/modules/admin';
import { createMailer } from '@/src/modules/email';
import { requirePlatformAdmin } from '@/src/server/admin-auth';
import { jsonError } from '@/src/server/api-error';
import { getEnv } from '@/src/server/env';

type RouteContext = { params: Promise<{ creatorId: string }> };

export async function POST(request: Request, context: RouteContext) {
  const auth = await requirePlatformAdmin(request);
  if (!auth.ok) {
    // Non-admins: 404 to avoid revealing admin API surface.
    return jsonError(404, 'not_found', 'Not found.');
  }

  const { creatorId } = await context.params;
  if (!z.string().uuid().safeParse(creatorId).success) {
    return jsonError(400, 'validation_error', 'creatorId must be a UUID.');
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, 'validation_error', 'Invalid JSON body.');
  }

  const parsed = adminPageActionSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(400, 'validation_error', 'Invalid moderation action.');
  }

  const env = getEnv();
  const mailer = createMailer({
    resendApiKey: env.RESEND_API_KEY,
    emailFrom: env.EMAIL_FROM,
    emailReplyTo: env.EMAIL_REPLY_TO || undefined,
  });

  const result = await moderateCreatorPage({
    db: getDb(),
    creatorId,
    actorUserId: auth.productUserId,
    action: parsed.data,
    mailer,
    appOrigin: env.NEXT_PUBLIC_APP_URL,
    pepper: env.HASH_PEPPER,
  });

  if (!result.ok) {
    if (result.code === 'not_found') {
      return jsonError(404, 'not_found', result.message);
    }
    return jsonError(400, 'validation_error', result.message);
  }

  return Response.json({ ok: true, visibility: result.visibility });
}
