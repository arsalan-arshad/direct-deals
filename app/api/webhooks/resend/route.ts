/**
 * POST /api/webhooks/resend — Resend bounce/complaint → email_suppressions
 * (docs/API_ROUTES.md §7). Requires RESEND_WEBHOOK_SECRET (whsec_… from Resend).
 */
import { NextResponse } from 'next/server';

import { getDb } from '@/src/db/client';
import { applyEmailSuppressions } from '@/src/modules/email/apply-suppression';
import { suppressionIntentsFromResendEvent } from '@/src/modules/email/resend-webhook';
import { jsonError } from '@/src/server/api-error';
import { getEnv } from '@/src/server/env';
import { verifyResendWebhook } from '@/src/server/verify-resend-webhook';

export async function POST(request: Request) {
  const env = getEnv();
  if (!env.RESEND_WEBHOOK_SECRET) {
    // Fail closed — never invent a secret. Arsalan sets this from Resend UI.
    return jsonError(
      503,
      'webhook_not_configured',
      'Resend webhook signing secret is not configured.',
    );
  }

  const rawBody = await request.text();
  const verified = verifyResendWebhook({
    payload: rawBody,
    headers: {
      id: request.headers.get('svix-id') ?? undefined,
      timestamp: request.headers.get('svix-timestamp') ?? undefined,
      signature: request.headers.get('svix-signature') ?? undefined,
    },
    webhookSecret: env.RESEND_WEBHOOK_SECRET,
  });

  if (!verified.ok) {
    return jsonError(
      401,
      'invalid_signature',
      verified.code === 'missing_headers'
        ? 'Missing Resend/Svix signature headers.'
        : 'Invalid Resend webhook signature.',
    );
  }

  const intents = suppressionIntentsFromResendEvent(verified.payload);
  if (intents.length === 0) {
    // Ack ignored event types so Resend does not retry.
    return NextResponse.json({ ok: true, applied: 0 });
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

  try {
    const results = await applyEmailSuppressions(db, env.HASH_PEPPER, intents);
    // Log hashes + reasons only — never raw emails (privacy).
    console.info('[webhook:resend]', {
      eventTypes: [...new Set(intents.map((i) => i.eventType))],
      applied: results.length,
      inserted: results.filter((r) => r.inserted).length,
      emailHashes: results.map((r) => r.emailHash.slice(0, 12)),
    });
    return NextResponse.json({
      ok: true,
      applied: results.length,
      inserted: results.filter((r) => r.inserted).length,
    });
  } catch {
    return jsonError(503, 'screening_unavailable', 'Could not store suppressions.');
  }
}
