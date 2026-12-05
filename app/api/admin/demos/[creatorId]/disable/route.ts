import { z } from 'zod';

import { getDb } from '@/src/db/client';
import { disableDemoPage } from '@/src/modules/admin';
import { requirePlatformAdmin } from '@/src/server/admin-auth';
import { jsonError } from '@/src/server/api-error';

type RouteContext = { params: Promise<{ creatorId: string }> };

export async function POST(request: Request, context: RouteContext) {
  const auth = await requirePlatformAdmin(request);
  if (!auth.ok) {
    return jsonError(404, 'not_found', 'Not found.');
  }

  const { creatorId } = await context.params;
  if (!z.string().uuid().safeParse(creatorId).success) {
    return jsonError(400, 'validation_error', 'creatorId must be a UUID.');
  }

  const result = await disableDemoPage({
    db: getDb(),
    creatorId,
    actorUserId: auth.productUserId,
  });

  if (!result.ok) {
    return jsonError(404, 'not_found', 'Demo not found.');
  }

  return Response.json({ ok: true });
}
