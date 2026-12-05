import { z } from 'zod';

import { getDb } from '@/src/db/client';
import { deleteAdminBrief } from '@/src/modules/admin';
import { requirePlatformAdmin } from '@/src/server/admin-auth';
import { jsonError } from '@/src/server/api-error';

type RouteContext = { params: Promise<{ id: string }> };

export async function DELETE(request: Request, context: RouteContext) {
  const auth = await requirePlatformAdmin(request);
  if (!auth.ok) {
    return jsonError(404, 'not_found', 'Not found.');
  }

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return jsonError(400, 'validation_error', 'id must be a UUID.');
  }

  const result = await deleteAdminBrief(getDb(), id, auth.productUserId);
  if (!result.ok) {
    return jsonError(404, 'not_found', 'Brief not found.');
  }
  return Response.json({ ok: true });
}
