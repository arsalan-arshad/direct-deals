/**
 * POST /api/onboarding/agency — self-serve agency + optional roster invites.
 */
import { getDb } from '@/src/db/client';
import {
  createAgencyFromOnboarding,
  createAgencyOnboardingSchema,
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

  if (!session.roles) {
    return jsonError(403, 'forbidden', 'Account not ready.');
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, 'validation_error', 'Invalid JSON body.');
  }

  const parsed = createAgencyOnboardingSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(400, 'validation_error', 'Invalid agency onboarding payload.');
  }

  try {
    const result = await createAgencyFromOnboarding({
      db: getDb(),
      roles: session.roles,
      data: parsed.data,
    });

    if (!result.ok) {
      const status =
        result.code === 'already_member' || result.code === 'slug_taken' ? 409 : 403;
      return jsonError(status, result.code, result.message);
    }

    return Response.json(
      {
        agencyId: result.agencyId,
        slug: result.slug,
        invitedHandles: result.invitedHandles,
        skippedHandles: result.skippedHandles,
      },
      { status: 201 },
    );
  } catch {
    return jsonError(503, 'screening_unavailable', 'Onboarding unavailable.');
  }
}
