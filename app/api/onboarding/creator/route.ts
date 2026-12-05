/**
 * POST /api/onboarding/creator — self-serve creator page (pending_review).
 */
import { getDb } from '@/src/db/client';
import {
  createCreatorFromOnboarding,
  createCreatorOnboardingSchema,
} from '@/src/modules/onboarding';
import { jsonError } from '@/src/server/api-error';
import { requireDashboardApiSession } from '@/src/server/require-session';

export async function POST(request: Request) {
  const session = await requireDashboardApiSession();
  if ('error' in session) {
    return jsonError(
      session.error === 'unauthenticated' ? 401 : 403,
      session.error,
      session.error === 'unauthenticated'
        ? 'Sign in required.'
        : 'Account not ready.',
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, 'validation_error', 'Invalid JSON body.');
  }

  const parsed = createCreatorOnboardingSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(400, 'validation_error', 'Invalid creator onboarding payload.');
  }

  try {
    const result = await createCreatorFromOnboarding({
      db: getDb(),
      productUserId: session.productUserId,
      data: parsed.data,
    });

    if (!result.ok) {
      const status =
        result.code === 'handle_taken' || result.code === 'already_has_page'
          ? 409
          : result.code === 'handle_invalid'
            ? 400
            : 403;
      return jsonError(status, result.code, result.message);
    }

    return Response.json(
      {
        creatorId: result.creatorId,
        handle: result.handle,
        ownershipVerificationCode: result.ownershipVerificationCode,
        visibility: 'pending_review',
      },
      { status: 201 },
    );
  } catch {
    return jsonError(503, 'screening_unavailable', 'Onboarding unavailable.');
  }
}
