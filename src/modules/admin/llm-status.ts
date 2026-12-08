/**
 * Admin-facing LLM status: merge process memory with latest failed screening_runs.
 */
import { desc, eq, isNotNull, or } from 'drizzle-orm';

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
    const fromDb = await getLatestFailedScreeningStatus(input.db);
    return mergeLlmConfigStatus(base, fromDb);
  } catch {
    return base;
  }
}
