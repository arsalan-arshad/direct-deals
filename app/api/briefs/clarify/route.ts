import { NextResponse } from 'next/server';

import { getDb } from '@/src/db/client';
import { clarifyAnswersSchema, submitClarifyAnswers } from '@/src/modules/briefs';
import { createMailer } from '@/src/modules/email';
import { jsonError } from '@/src/server/api-error';
import { getEnv } from '@/src/server/env';

/**
 * POST /api/briefs/clarify — brand answers Gatekeeper clarifying questions.
 * Triggers one re-screen with allowClarifyingQuestions=false.
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, 'validation_error', 'Request body must be JSON.');
  }

  const parsed = clarifyAnswersSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(400, 'validation_error', 'Invalid clarification payload.');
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

  const mailer = createMailer({
    resendApiKey: env.RESEND_API_KEY,
    emailFrom: env.EMAIL_FROM,
    emailReplyTo: env.EMAIL_REPLY_TO,
  });

  let result;
  try {
    result = await submitClarifyAnswers(db, parsed.data, {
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
      appOrigin: env.NEXT_PUBLIC_APP_URL.replace(/\/$/, ''),
    });
  } catch {
    return jsonError(503, 'screening_unavailable', 'Clarification submit unavailable.');
  }

  if (!result.ok) {
    if (result.code === 'invalid_token') {
      return jsonError(404, 'not_found', 'Invalid or unknown clarification link.');
    }
    if (result.code === 'token_expired') {
      return jsonError(410, 'token_expired', 'This clarification link has expired.');
    }
    if (result.code === 'already_answered') {
      return jsonError(409, 'already_answered', 'These questions were already answered.');
    }
    return jsonError(400, 'validation_error', 'Invalid clarification answers.');
  }

  return NextResponse.json({ ok: true, briefId: result.briefId });
}
