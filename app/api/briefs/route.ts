import { NextResponse } from 'next/server';

import { getDb } from '@/src/db/client';
import {
  briefEmailCreatorBucketKey,
  briefIpBucketKey,
  briefSubmitSchema,
  consumeRateLimit,
  hashWithPepper,
  submitBrief,
} from '@/src/modules/briefs';
import { getPublicCreatorPageByHandle } from '@/src/modules/creators';
import { createMailer, sendBrandUnderReview } from '@/src/modules/email';
import { jsonError } from '@/src/server/api-error';
import { getEnv } from '@/src/server/env';
import { getRequestIp } from '@/src/server/request-ip';

/**
 * POST /api/briefs — brand brief submit (API_ROUTES §3, Phase 4).
 * Screening trigger is Phase 5; status stays `new` / screening `pending`.
 * DB failures fail closed as 503 (never 500).
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, 'validation_error', 'Request body must be JSON.');
  }

  const parsed = briefSubmitSchema.safeParse(body);
  if (!parsed.success) {
    // Honeypot short-circuit even on partial bodies: if company is non-empty, fake OK.
    if (
      body &&
      typeof body === 'object' &&
      'company' in body &&
      typeof (body as { company?: unknown }).company === 'string' &&
      (body as { company: string }).company.trim().length > 0
    ) {
      return honeypotOk();
    }
    return jsonError(400, 'validation_error', 'Invalid brief payload.');
  }

  if (parsed.data.company.trim().length > 0) {
    return honeypotOk();
  }

  if (!process.env.DATABASE_URL) {
    return jsonError(503, 'screening_unavailable', 'Database is not configured.');
  }

  const env = getEnv();
  let db;
  try {
    db = getDb();
  } catch {
    return jsonError(503, 'screening_unavailable', 'Database is not configured.');
  }

  let page;
  try {
    page = await getPublicCreatorPageByHandle(db, parsed.data.creatorHandle);
  } catch {
    return jsonError(503, 'screening_unavailable', 'Brief eligibility check unavailable.');
  }

  // Rate limits before insert (hashed IP + email/creator).
  const rawIp = getRequestIp(request);
  const ipHash = rawIp
    ? hashWithPepper(rawIp, env.HASH_PEPPER)
    : hashWithPepper('unknown', env.HASH_PEPPER);
  const emailHash = hashWithPepper(parsed.data.contactEmail, env.HASH_PEPPER);

  try {
    const ipLimit = await consumeRateLimit(db, {
      bucketKey: briefIpBucketKey(ipHash),
      limit: env.BRIEF_RATE_LIMIT_PER_IP_PER_HOUR,
      windowMs: 60 * 60 * 1000,
    });
    if (!ipLimit.ok) {
      return jsonError(429, 'rate_limited', 'Too many requests. Try again later.');
    }

    // Need creator id for email/creator bucket — eligibility inside submit, but rate limit needs id.
    // Use page load: if no public page, still run submit for consistent 404/403 codes.
    if (page) {
      const emailLimit = await consumeRateLimit(db, {
        bucketKey: briefEmailCreatorBucketKey(emailHash, page.id),
        limit: env.BRIEF_RATE_LIMIT_PER_EMAIL_PER_CREATOR_PER_DAY,
        windowMs: 24 * 60 * 60 * 1000,
      });
      if (!emailLimit.ok) {
        return jsonError(429, 'rate_limited', 'Too many requests. Try again later.');
      }
    }
  } catch {
    return jsonError(503, 'screening_unavailable', 'Brief rate limit check unavailable.');
  }

  let result;
  try {
    result = await submitBrief({
      db,
      input: parsed.data,
      submitterIpHash: ipHash,
      creatorDisplayName: page?.displayName,
      agencyName: page?.managedBy?.name ?? null,
    });
  } catch {
    return jsonError(503, 'screening_unavailable', 'Brief submission unavailable.');
  }

  if (!result.ok) {
    if (result.code === 'creator_not_found') {
      return jsonError(404, 'not_found', 'Creator not found.');
    }
    if (result.code === 'invalid_package') {
      return jsonError(400, 'validation_error', 'Selected package is not available.');
    }
    return jsonError(403, 'briefs_disabled', 'This page does not accept briefs.');
  }

  const origin = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, '');
  const statusUrl = `${origin}/brief-status/${encodeURIComponent(result.statusToken)}`;

  const mailer = createMailer({
    resendApiKey: env.RESEND_API_KEY,
    emailFrom: env.EMAIL_FROM,
    emailReplyTo: env.EMAIL_REPLY_TO,
  });

  // Idempotent E2 — failures logged by status only; brand still gets 201 + status token.
  try {
    const emailResult = await sendBrandUnderReview({
      db,
      mailer,
      pepper: env.HASH_PEPPER,
      briefId: result.briefId,
      contactEmail: result.contactEmail,
      contactName: result.contactName,
      creatorDisplayName: result.creatorDisplayName,
      agencyName: result.agencyName,
      statusUrl,
      appOrigin: origin,
    });
    if (!emailResult.ok) {
      console.info('[email:e2]', { briefId: result.briefId, error: emailResult.error });
    }
  } catch {
    console.info('[email:e2]', { briefId: result.briefId, error: 'send_failed' });
  }

  return NextResponse.json(
    {
      briefId: result.briefId,
      statusToken: result.statusToken,
      message: 'Your brief is under review',
    },
    { status: 201 },
  );
}

function honeypotOk() {
  return NextResponse.json(
    { briefId: null, statusToken: null, message: 'Your brief is under review' },
    { status: 201 },
  );
}
