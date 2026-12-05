import { NextResponse } from 'next/server';

import { getDb } from '@/src/db/client';
import { createMailer, sendStatsReminder } from '@/src/modules/email';
import { jsonError } from '@/src/server/api-error';
import { getEnv } from '@/src/server/env';
import { requireDashboardApiSession } from '@/src/server/require-session';

type Params = { params: Promise<{ id: string }> };

/**
 * POST /api/creators/[id]/stats-reminder — optional E9 send (platform admin).
 * At most weekly per recipient; no scheduled cron in MVP.
 */
export async function POST(_request: Request, { params }: Params) {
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

  if (!session.roles.isPlatformAdmin) {
    return jsonError(403, 'forbidden', 'Platform admin only.');
  }

  const { id } = await params;
  if (!id) {
    return jsonError(400, 'validation_error', 'Creator id required.');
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
    const result = await sendStatsReminder({
      db,
      mailer,
      pepper: env.HASH_PEPPER,
      creatorId: id,
      staleAfterDays: env.STATS_STALE_AFTER_DAYS,
      appOrigin: env.NEXT_PUBLIC_APP_URL,
    });

    if (!result.ok) {
      return jsonError(503, 'screening_unavailable', result.error);
    }

    return NextResponse.json({
      ok: true,
      skipped: result.skipped,
      reason: result.reason,
      sentCount: result.sentCount,
    });
  } catch {
    return jsonError(
      503,
      'screening_unavailable',
      'Stats reminder unavailable.',
    );
  }
}
