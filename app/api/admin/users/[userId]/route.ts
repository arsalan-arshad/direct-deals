import { z } from 'zod';

import { getDb } from '@/src/db/client';
import { adminUserPatchSchema, patchAdminUser } from '@/src/modules/admin';
import { requirePlatformAdmin } from '@/src/server/admin-auth';
import { jsonError } from '@/src/server/api-error';

type RouteContext = { params: Promise<{ userId: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  const auth = await requirePlatformAdmin(request);
  if (!auth.ok) {
    return jsonError(404, 'not_found', 'Not found.');
  }

  const { userId } = await context.params;
  if (!z.string().uuid().safeParse(userId).success) {
    return jsonError(400, 'validation_error', 'userId must be a UUID.');
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, 'validation_error', 'Invalid JSON body.');
  }

  const parsed = adminUserPatchSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(400, 'validation_error', 'Invalid user patch.');
  }

  const result = await patchAdminUser({
    db: getDb(),
    userId,
    actorUserId: auth.productUserId,
    patch: parsed.data,
  });

  if (!result.ok) {
    return jsonError(
      result.code === 'not_found' ? 404 : 403,
      result.code,
      result.message,
    );
  }

  return Response.json({ ok: true });
}
