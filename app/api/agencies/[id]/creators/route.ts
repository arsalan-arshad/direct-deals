import { NextResponse } from 'next/server';

import { getDb } from '@/src/db/client';
import {
  inviteAgencyCreator,
  inviteAgencyCreatorSchema,
} from '@/src/modules/agencies';
import { createMailer } from '@/src/modules/email';
import { jsonError } from '@/src/server/api-error';
import { getEnv } from '@/src/server/env';
import { requireDashboardApiSession } from '@/src/server/require-session';

type Params = { params: Promise<{ id: string }> };

/**
 * POST /api/agencies/[id]/creators — invite/link creator to roster (admin).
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
    return jsonError(400, 'validation_error', 'Agency id required.');
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, 'validation_error', 'Request body must be JSON.');
  }

  const parsed = inviteAgencyCreatorSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(400, 'validation_error', 'Invalid creator invite payload.');
  }

  if (!process.env.DATABASE_URL) {
    return jsonError(503, 'screening_unavailable', 'Database is not configured.');
  }

  let db;
  try {
    db = getDb();
  } catch {
    return jsonError(503, 'screening_unavailable', 'Database is not configured.');
  }

  const env = getEnv();
  const mailer = createMailer({
    resendApiKey: env.RESEND_API_KEY,
    emailFrom: env.EMAIL_FROM,
    emailReplyTo: env.EMAIL_REPLY_TO,
  });

  try {
    const result = await inviteAgencyCreator({
      db,
      roles: session.roles,
      agencyId: id,
      patch: parsed.data,
      mailer,
      pepper: env.HASH_PEPPER,
      appOrigin: env.NEXT_PUBLIC_APP_URL,
    });

    if (!result.ok) {
      if (result.code === 'forbidden') {
        return jsonError(403, 'forbidden', 'Only agency admins can invite creators.');
      }
      if (result.code === 'not_found') {
        return jsonError(404, 'not_found', 'Agency or creator handle not found.');
      }
      if (result.code === 'already_linked') {
        return jsonError(
          409,
          'already_linked',
          'That creator is already on this roster.',
        );
      }
      if (result.code === 'active_elsewhere') {
        return jsonError(
          409,
          'active_elsewhere',
          'That creator already has an active agency.',
        );
      }
      return jsonError(403, 'forbidden', 'Could not invite creator.');
    }

    return NextResponse.json({
      ok: true,
      creatorId: result.creatorId,
      status: result.status,
      emailSent: result.emailSent,
    });
  } catch {
    return jsonError(503, 'screening_unavailable', 'Creator invite unavailable.');
  }
}
