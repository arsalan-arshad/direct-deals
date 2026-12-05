import { getDb } from '@/src/db/client';
import { createDemoPage, createDemoPageSchema } from '@/src/modules/admin';
import { requirePlatformAdmin } from '@/src/server/admin-auth';
import { jsonError } from '@/src/server/api-error';
import { getEnv } from '@/src/server/env';

export async function POST(request: Request) {
  const auth = await requirePlatformAdmin(request);
  if (!auth.ok) {
    return jsonError(404, 'not_found', 'Not found.');
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, 'validation_error', 'Invalid JSON body.');
  }

  const parsed = createDemoPageSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(400, 'validation_error', 'Invalid demo payload.');
  }

  const result = await createDemoPage({
    db: getDb(),
    actorUserId: auth.productUserId,
    data: parsed.data,
  });

  if (!result.ok) {
    return jsonError(
      result.code === 'handle_taken' ? 409 : 400,
      result.code,
      result.message,
    );
  }

  const origin = getEnv().NEXT_PUBLIC_APP_URL.replace(/\/$/, '');
  const demoUrl = `${origin}/demo/${result.handle}?t=${result.rawToken}`;

  return Response.json(
    {
      creatorId: result.creatorId,
      handle: result.handle,
      token: result.rawToken,
      demoUrl,
    },
    { status: 201 },
  );
}
