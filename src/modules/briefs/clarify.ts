/**
 * Brand clarifying-question answers + re-screen trigger.
 * Domain module: no Next.js imports.
 */
import { and, asc, eq, isNull } from 'drizzle-orm';
import { z } from 'zod';

import { briefClarifications, briefs, creators } from '@/src/db/schema';
import type { CreatorsDb } from '@/src/modules/creators/load-page-source';

import { clarifyTokenMatches, hashClarifyToken } from './clarify-tokens';
import { runBriefScreening, type RunScreeningConfig } from './screen';

export const clarifyAnswersSchema = z.object({
  token: z.string().min(20).max(200),
  answers: z
    .array(
      z.object({
        position: z.union([z.literal(1), z.literal(2)]),
        answer: z.string().trim().min(1).max(2000),
      }),
    )
    .min(1)
    .max(2),
});

export type ClarifyAnswersInput = z.infer<typeof clarifyAnswersSchema>;

export type ClarifyPageView =
  | {
      ok: true;
      briefId: string;
      creatorDisplayName: string;
      questions: Array<{ position: number; question: string }>;
      statusTokenHint: boolean;
      expired: false;
      alreadyAnswered: false;
    }
  | {
      ok: false;
      code: 'invalid_token' | 'token_expired' | 'already_answered';
      creatorDisplayName: string | null;
    };

async function findClarificationsByToken(
  db: CreatorsDb,
  rawToken: string,
): Promise<
  Array<{
    id: string;
    briefId: string;
    position: number;
    question: string;
    answer: string | null;
    tokenHash: string;
    answeredAt: Date | null;
    expiresAt: Date | null;
  }>
> {
  const tokenHash = hashClarifyToken(rawToken);
  const rows = await db
    .select({
      id: briefClarifications.id,
      briefId: briefClarifications.briefId,
      position: briefClarifications.position,
      question: briefClarifications.question,
      answer: briefClarifications.answer,
      tokenHash: briefClarifications.tokenHash,
      answeredAt: briefClarifications.answeredAt,
      expiresAt: briefClarifications.expiresAt,
    })
    .from(briefClarifications)
    .where(eq(briefClarifications.tokenHash, tokenHash))
    .orderBy(asc(briefClarifications.position));

  // Timing-safe verify even though we looked up by hash (defense in depth).
  return rows.filter((r) => clarifyTokenMatches(rawToken, r.tokenHash));
}

export async function getClarifyPageByToken(
  db: CreatorsDb,
  rawToken: string,
  now = new Date(),
): Promise<ClarifyPageView> {
  const rows = await findClarificationsByToken(db, rawToken);
  if (rows.length === 0) {
    return { ok: false, code: 'invalid_token', creatorDisplayName: null };
  }

  const briefId = rows[0]!.briefId;
  const briefRows = await db
    .select({
      creatorId: briefs.creatorId,
      screeningState: briefs.screeningState,
    })
    .from(briefs)
    .where(eq(briefs.id, briefId))
    .limit(1);
  const brief = briefRows[0];
  if (!brief) {
    return { ok: false, code: 'invalid_token', creatorDisplayName: null };
  }

  const creatorRows = await db
    .select({ displayName: creators.displayName })
    .from(creators)
    .where(eq(creators.id, brief.creatorId))
    .limit(1);
  const creatorDisplayName = creatorRows[0]?.displayName ?? null;

  if (rows.every((r) => r.answeredAt != null || r.answer != null)) {
    return { ok: false, code: 'already_answered', creatorDisplayName };
  }

  const expiresAt = rows[0]?.expiresAt;
  if (expiresAt && expiresAt.getTime() < now.getTime()) {
    return { ok: false, code: 'token_expired', creatorDisplayName };
  }

  return {
    ok: true,
    briefId,
    creatorDisplayName: creatorDisplayName ?? 'the creator',
    questions: rows.map((r) => ({
      position: r.position,
      question: r.question,
    })),
    statusTokenHint: true,
    expired: false,
    alreadyAnswered: false,
  };
}

export type SubmitClarifyResult =
  | { ok: true; briefId: string }
  | {
      ok: false;
      code: 'invalid_token' | 'token_expired' | 'already_answered' | 'validation_error';
    };

/**
 * Store answers and trigger one re-screen (no further clarifying questions).
 */
export async function submitClarifyAnswers(
  db: CreatorsDb,
  input: ClarifyAnswersInput,
  screeningConfig: Omit<RunScreeningConfig, 'db' | 'briefId' | 'allowClarifyingQuestions'>,
  now = new Date(),
): Promise<SubmitClarifyResult> {
  const rows = await findClarificationsByToken(db, input.token);
  if (rows.length === 0) return { ok: false, code: 'invalid_token' };

  const briefId = rows[0]!.briefId;

  if (rows.every((r) => r.answeredAt != null || r.answer != null)) {
    return { ok: false, code: 'already_answered' };
  }

  const expiresAt = rows[0]?.expiresAt;
  if (expiresAt && expiresAt.getTime() < now.getTime()) {
    return { ok: false, code: 'token_expired' };
  }

  const byPosition = new Map(input.answers.map((a) => [a.position, a.answer]));

  // Position 1 is required when present on the page.
  const first = rows.find((r) => r.position === 1);
  if (first && !byPosition.get(1)?.trim()) {
    return { ok: false, code: 'validation_error' };
  }

  for (const row of rows) {
    const answer = byPosition.get(row.position as 1 | 2) ?? null;
    if (row.position === 1 && (!answer || !answer.trim())) {
      return { ok: false, code: 'validation_error' };
    }
    await db
      .update(briefClarifications)
      .set({
        answer: answer?.trim() || null,
        answeredAt: now,
      })
      .where(
        and(
          eq(briefClarifications.id, row.id),
          isNull(briefClarifications.answeredAt),
        ),
      );
  }

  // Re-screen once without new questions.
  await runBriefScreening({
    ...screeningConfig,
    db,
    briefId,
    allowClarifyingQuestions: false,
  });

  return { ok: true, briefId };
}
