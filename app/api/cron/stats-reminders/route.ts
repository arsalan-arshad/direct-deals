/**
 * POST /api/cron/stats-reminders
 * Protected by Authorization: Bearer $CRON_SECRET (Railway cron / scheduler).
 * Idempotent via outbound_emails ledger inside sendStatsReminder.
 */
import { timingSafeEqual } from 'node:crypto';

import { getDb } from '@/src/db/client';
import { createMailer, runWeeklyStatsReminders } from '@/src/modules/email';
import { jsonError } from '@/src/server/api-error';
import { getEnv } from '@/src/server/env';

function bearerMatches(header: string | null, secret: string): boolean {
  if (!header || !header.toLowerCase().startsWith('bearer ')) return false;
  const presented = header.slice('bearer '.length).trim();
  if (!presented || !secret) return false;
  const a = Buffer.from(presented);
  const b = Buffer.from(secret);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  const env = getEnv();
  if (!env.CRON_SECRET) {
    return jsonError(503, 'webhook_not_configured', 'CRON_SECRET is not configured.');
  }
  if (!bearerMatches(request.headers.get('authorization'), env.CRON_SECRET)) {
    return jsonError(401, 'unauthenticated', 'Invalid cron secret.');
  }

  if (!process.env.DATABASE_URL) {
    return jsonError(503, 'screening_unavailable', 'Database is not configured.');
  }

  const mailer = createMailer({
    resendApiKey: env.RESEND_API_KEY,
    emailFrom: env.EMAIL_FROM,
    emailReplyTo: env.EMAIL_REPLY_TO || undefined,
  });

  const result = await runWeeklyStatsReminders({
    db: getDb(),
    mailer,
    pepper: env.HASH_PEPPER,
    staleAfterDays: env.STATS_STALE_AFTER_DAYS,
    appOrigin: env.NEXT_PUBLIC_APP_URL,
  });

  return Response.json({ ok: true, ...result });
}
