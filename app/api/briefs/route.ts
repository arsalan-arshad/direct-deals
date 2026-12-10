import { after, NextResponse } from 'next/server';

import { getDb } from '@/src/db/client';
import {
  briefCreatorDailyBucketKey,
  briefEmailCreatorBucketKey,
  briefIpBucketKey,
  briefSubmitSchema,
  consumeRateLimit,
  hashWithPepper,
  runAutoRescreenAttempts,
  runBriefScreening,
  shouldQueueAutoRescreen,
  submitBrief,
} from '@/src/modules/briefs';
import { getPublicCreatorPageByHandle } from '@/src/modules/creators';
import { createMailer, sendBrandUnderReview } from '@/src/modules/email';
import { jsonError } from '@/src/server/api-error';
import { briefRateLimitPerIp, getEnv } from '@/src/server/env';
import { getRequestIp } from '@/src/server/request-ip';

/**
 * POST /api/briefs — brand brief submit (API_ROUTES §3).
 * Responds 201 quickly; Gatekeeper screening runs in `after()` (Phase 5).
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

  let pageResult;
  try {
    pageResult = await getPublicCreatorPageByHandle(db, parsed.data.creatorHandle);
  } catch {
    return jsonError(503, 'screening_unavailable', 'Brief eligibility check unavailable.');
  }
  if (!pageResult.ok && pageResult.code === 'unavailable') {
    return jsonError(503, 'screening_unavailable', 'Brief eligibility check unavailable.');
  }
  const page = pageResult.ok ? pageResult.page : null;

  const rawIp = getRequestIp(request);
  const ipHash = rawIp
    ? hashWithPepper(rawIp, env.HASH_PEPPER)
    : hashWithPepper('unknown', env.HASH_PEPPER);
  const emailHash = hashWithPepper(parsed.data.contactEmail, env.HASH_PEPPER);

  // Rate limits before any insert or "thanks" email (validation already passed).
  try {
    const ipLimit = await consumeRateLimit(db, {
      bucketKey: briefIpBucketKey(ipHash),
      limit: briefRateLimitPerIp(env),
      windowMs: 60 * 60 * 1000,
    });
    if (!ipLimit.ok) {
      return jsonError(429, 'rate_limited', 'Too many requests. Try again later.');
    }

    if (page) {
      const emailLimit = await consumeRateLimit(db, {
        bucketKey: briefEmailCreatorBucketKey(emailHash, page.id),
        limit: env.BRIEF_RATE_LIMIT_PER_EMAIL_PER_CREATOR_PER_DAY,
        windowMs: 24 * 60 * 60 * 1000,
      });
      if (!emailLimit.ok) {
        return jsonError(429, 'rate_limited', 'Too many requests. Try again later.');
      }

      const creatorDayLimit = await consumeRateLimit(db, {
        bucketKey: briefCreatorDailyBucketKey(page.id),
        limit: env.BRIEF_RATE_LIMIT_PER_CREATOR_PER_DAY,
        windowMs: 24 * 60 * 60 * 1000,
      });
      if (!creatorDayLimit.ok) {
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
      return jsonError(
        404,
        'creator_not_found',
        'This creator page is not available.',
      );
    }
    if (result.code === 'unavailable') {
      return jsonError(503, 'screening_unavailable', 'Brief eligibility check unavailable.');
    }
    if (result.code === 'invalid_package') {
      return jsonError(400, 'validation_error', 'Selected package is not available.');
    }
    return jsonError(
      403,
      'briefs_disabled',
      'This creator is not accepting briefs right now.',
    );
  }

  const origin = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, '');
  const statusUrl = `${origin}/brief-status/${encodeURIComponent(result.statusToken)}`;

  const mailer = createMailer({
    resendApiKey: env.RESEND_API_KEY,
    emailFrom: env.EMAIL_FROM,
    emailReplyTo: env.EMAIL_REPLY_TO,
  });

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

  const briefId = result.briefId;
  after(async () => {
    const llmConfig = {
      geminiApiKey: env.GEMINI_API_KEY,
      geminiModel: env.GEMINI_MODEL,
      groqApiKey: env.GROQ_API_KEY,
      groqModel: env.GROQ_MODEL,
      timeoutMs: env.LLM_TIMEOUT_MS,
      promptVersion: env.SCREENING_PROMPT_VERSION,
      websiteCheckTimeoutMs: env.WEBSITE_CHECK_TIMEOUT_MS,
      dailyLimitPerCreator: env.GATEKEEPER_DAILY_LIMIT_PER_CREATOR,
    };
    try {
      const screening = await runBriefScreening({
        db: getDb(),
        briefId,
        llmConfig,
        mailer,
        pepper: env.HASH_PEPPER,
        appOrigin: origin,
        allowClarifyingQuestions: true,
      });
      if (
        screening.ok &&
        screening.screeningState === 'needs_review' &&
        shouldQueueAutoRescreen(screening.outcome)
      ) {
        await runAutoRescreenAttempts({
          db: getDb(),
          briefId,
          llmConfig,
          mailer,
          pepper: env.HASH_PEPPER,
          appOrigin: origin,
        });
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'screening_failed';
      console.info('[gatekeeper]', { briefId, error: message });
    }
  });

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
