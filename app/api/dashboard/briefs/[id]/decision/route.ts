import { NextResponse } from 'next/server';

import { getDb } from '@/src/db/client';
import { briefDecisionSchema, decideBrief } from '@/src/modules/briefs';
import {
  createMailer,
  sendBrandDeclined,
  sendIntroAcceptedEmails,
} from '@/src/modules/email';
import { jsonError } from '@/src/server/api-error';
import { getEnv } from '@/src/server/env';
import { requireDashboardApiSession } from '@/src/server/require-session';

type Params = { params: Promise<{ id: string }> };

/**
 * POST /api/dashboard/briefs/[id]/decision — Accept / Decline (API_ROUTES §4).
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
    return jsonError(400, 'validation_error', 'Brief id required.');
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, 'validation_error', 'Request body must be JSON.');
  }

  const parsed = briefDecisionSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(400, 'validation_error', 'Invalid decision payload.');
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
  const origin = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, '');

  try {
    const result = await decideBrief({
      db,
      roles: session.roles,
      briefId: id,
      decision: parsed.data,
      email: {
        mailer,
        pepper: env.HASH_PEPPER,
        appOrigin: origin,
        sendIntroEmails: sendIntroAcceptedEmails,
        sendDeclineEmail: sendBrandDeclined,
      },
    });

    if (!result.ok) {
      if (result.code === 'already_decided') {
        return jsonError(409, 'already_decided', 'This brief was already decided.');
      }
      if (result.code === 'forbidden') {
        return jsonError(403, 'forbidden', 'You cannot decide this brief.');
      }
      if (result.code === 'not_found') {
        return jsonError(404, 'not_found', 'Brief not found.');
      }
      return jsonError(503, 'screening_unavailable', 'Decision email failed.');
    }

    return NextResponse.json({
      status: result.status,
      decidedByRole: result.decidedByRole,
    });
  } catch {
    return jsonError(503, 'screening_unavailable', 'Decision unavailable.');
  }
}
