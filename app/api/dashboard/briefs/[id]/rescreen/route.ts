/**
 * POST /api/dashboard/briefs/[id]/rescreen
 * Owner / agency member / platform admin. Rate-limited. For needs_review (and manual retry).
 */
import { eq } from 'drizzle-orm';
import { z } from 'zod';

import { getDb } from '@/src/db/client';
import { briefs } from '@/src/db/schema';
import {
  canViewCreatorBriefs,
  consumeRateLimit,
  runBriefScreening,
} from '@/src/modules/briefs';
import { createMailer } from '@/src/modules/email';
import { jsonError } from '@/src/server/api-error';
import { getEnv } from '@/src/server/env';
import { requireDashboardApiSession } from '@/src/server/require-session';

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(_request: Request, context: RouteContext) {
  const session = await requireDashboardApiSession();
  if ('error' in session) {
    return jsonError(
      session.error === 'unauthenticated' ? 401 : 403,
      session.error,
      session.error === 'unauthenticated' ? 'Sign in required.' : 'Forbidden.',
    );
  }

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return jsonError(400, 'validation_error', 'id must be a UUID.');
  }

  const env = getEnv();
  let db;
  try {
    db = getDb();
  } catch {
    return jsonError(503, 'screening_unavailable', 'Database is not configured.');
  }

  const rows = await db
    .select({
      id: briefs.id,
      creatorId: briefs.creatorId,
      screeningState: briefs.screeningState,
    })
    .from(briefs)
    .where(eq(briefs.id, id))
    .limit(1);
  const brief = rows[0];
  if (!brief) {
    return jsonError(404, 'not_found', 'Brief not found.');
  }

  if (!canViewCreatorBriefs(session.roles, brief.creatorId)) {
    return jsonError(404, 'not_found', 'Brief not found.');
  }

  if (
    brief.screeningState !== 'needs_review' &&
    brief.screeningState !== 'screened' &&
    brief.screeningState !== 'pending'
  ) {
    return jsonError(
      409,
      'invalid_transition',
      'Brief cannot be re-screened in its current state.',
    );
  }

  const rate = await consumeRateLimit(db, {
    bucketKey: `rescreen:user:${session.productUserId}`,
    limit: 10,
    windowMs: 60 * 60 * 1000,
  });
  if (!rate.ok) {
    return jsonError(429, 'rate_limited', 'Too many re-screens. Try again later.');
  }

  const mailer = createMailer({
    resendApiKey: env.RESEND_API_KEY,
    emailFrom: env.EMAIL_FROM,
    emailReplyTo: env.EMAIL_REPLY_TO || undefined,
  });

  const result = await runBriefScreening({
    db,
    briefId: brief.id,
    llmConfig: {
      geminiApiKey: env.GEMINI_API_KEY,
      geminiModel: env.GEMINI_MODEL,
      groqApiKey: env.GROQ_API_KEY,
      groqModel: env.GROQ_MODEL,
      timeoutMs: env.LLM_TIMEOUT_MS,
      promptVersion: env.SCREENING_PROMPT_VERSION,
      websiteCheckTimeoutMs: env.WEBSITE_CHECK_TIMEOUT_MS,
      dailyLimitPerCreator: env.GATEKEEPER_DAILY_LIMIT_PER_CREATOR,
    },
    mailer,
    pepper: env.HASH_PEPPER,
    appOrigin: env.NEXT_PUBLIC_APP_URL,
    allowClarifyingQuestions: false,
  });

  if (!result.ok) {
    if (result.code === 'rate_limited') {
      return jsonError(429, 'rate_limited', 'Screening rate limited.');
    }
    if (result.code === 'already_running') {
      return jsonError(409, 'invalid_transition', 'Screening already running.');
    }
    return jsonError(503, 'screening_unavailable', 'Re-screen unavailable.');
  }

  return Response.json({
    ok: true,
    screeningState: result.screeningState,
    score: result.outcome.finalScore,
  });
}
