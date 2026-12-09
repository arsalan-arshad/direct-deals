/**
 * Admin-facing LLM status: merge process memory with screening_runs history.
 */
import { and, desc, eq, isNotNull, isNull, ne, or } from 'drizzle-orm';

import { screeningRuns } from '@/src/db/schema';
import {
  adminReasonFromStoredError,
  getLlmConfigStatus,
  mergeLlmConfigStatus,
  type LlmConfigStatus,
} from '@/src/modules/gatekeeper';

import type { AdminDb } from './overview';

/**
 * Latest failed screening run from DB (schema_invalid, provider errors, needs_review).
 * Never returns brief text — only error codes / admin summaries.
 */
export async function getLatestFailedScreeningStatus(
  db: AdminDb,
): Promise<{ at: string; summary: string } | null> {
  const rows = await db
    .select({
      error: screeningRuns.error,
      schemaValid: screeningRuns.schemaValid,
      createdAt: screeningRuns.createdAt,
      recommendation: screeningRuns.recommendation,
    })
    .from(screeningRuns)
    .where(
      or(
        isNotNull(screeningRuns.error),
        eq(screeningRuns.schemaValid, false),
        eq(screeningRuns.recommendation, 'needs_review'),
      ),
    )
    .orderBy(desc(screeningRuns.createdAt))
    .limit(1);

  const row = rows[0];
  if (!row) return null;

  const fromError = adminReasonFromStoredError(row.error);
  const summary =
    fromError ??
    (row.schemaValid === false
      ? 'schema_invalid'
      : row.recommendation === 'needs_review'
        ? 'needs_review'
        : 'Screening failed');

  return {
    at: row.createdAt.toISOString(),
    summary,
  };
}

/**
 * Latest successful LLM-backed screening run (survives deploys).
 * Never returns brief text — only provider/model labels.
 */
export async function getLatestSuccessfulScreeningStatus(
  db: AdminDb,
): Promise<{ at: string; summary: string } | null> {
  const rows = await db
    .select({
      provider: screeningRuns.provider,
      model: screeningRuns.model,
      createdAt: screeningRuns.createdAt,
    })
    .from(screeningRuns)
    .where(
      and(
        eq(screeningRuns.schemaValid, true),
        isNull(screeningRuns.error),
        ne(screeningRuns.provider, 'none'),
      ),
    )
    .orderBy(desc(screeningRuns.createdAt))
    .limit(1);

  const row = rows[0];
  if (!row) return null;

  const provider = row.provider.trim() || 'llm';
  const summary = row.model?.trim()
    ? `${provider} (${row.model.trim()})`
    : provider;

  return {
    at: row.createdAt.toISOString(),
    summary,
  };
}

export async function resolveAdminLlmConfigStatus(input: {
  geminiApiKey: string;
  groqApiKey: string;
  geminiModel: string;
  groqModel: string;
  db?: AdminDb | null;
}): Promise<LlmConfigStatus> {
  const base = getLlmConfigStatus(input);
  if (!input.db) return base;
  try {
    const [failure, success] = await Promise.all([
      getLatestFailedScreeningStatus(input.db),
      getLatestSuccessfulScreeningStatus(input.db),
    ]);
    return mergeLlmConfigStatus(base, { failure, success });
  } catch {
    return base;
  }
}
