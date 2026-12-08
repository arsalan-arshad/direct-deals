/**
 * Admin briefs list / detail / delete.
 * Domain module: no Next.js imports.
 */
import { and, desc, eq } from 'drizzle-orm';

import {
  auditEvents,
  briefs,
  creators,
  screeningRuns,
} from '@/src/db/schema';
import { adminReasonFromStoredError } from '@/src/modules/gatekeeper';

import type { AdminDb } from './overview';

export type AdminBriefListItem = {
  id: string;
  brandName: string;
  status: string;
  screeningState: string;
  latestScore: number | null;
  creatorHandle: string;
  createdAt: Date;
};

export async function listAdminBriefs(
  db: AdminDb,
  query: {
    status?: string;
    screeningState?: string;
    limit?: number;
  },
): Promise<AdminBriefListItem[]> {
  const limit = Math.min(query.limit ?? 50, 200);
  const filters = [];
  if (query.status) filters.push(eq(briefs.status, query.status as never));
  if (query.screeningState) {
    filters.push(eq(briefs.screeningState, query.screeningState as never));
  }

  return db
    .select({
      id: briefs.id,
      brandName: briefs.brandName,
      status: briefs.status,
      screeningState: briefs.screeningState,
      latestScore: briefs.latestScore,
      creatorHandle: creators.handle,
      createdAt: briefs.createdAt,
    })
    .from(briefs)
    .innerJoin(creators, eq(briefs.creatorId, creators.id))
    .where(filters.length ? and(...filters) : undefined)
    .orderBy(desc(briefs.createdAt))
    .limit(limit);
}

export type AdminBriefDetail = AdminBriefListItem & {
  creatorId: string;
  contactEmail: string;
  contactName: string;
  budgetRange: string;
  message: string | null;
  latestSummary: string | null;
  screeningRuns: Array<{
    id: string;
    runNumber: number;
    score: number | null;
    recommendation: string | null;
    summary: string | null;
    result: unknown;
    promptVersion: string | null;
    /** Raw screening_runs.error (JSON or legacy code). */
    error: string | null;
    /** Admin-only short reason, e.g. "Gemini: 401 invalid key; Groq: key absent". */
    errorReason: string | null;
    provider: string | null;
    model: string | null;
    createdAt: Date;
  }>;
};

export async function getAdminBriefDetail(
  db: AdminDb,
  briefId: string,
): Promise<AdminBriefDetail | null> {
  const rows = await db
    .select({
      id: briefs.id,
      brandName: briefs.brandName,
      status: briefs.status,
      screeningState: briefs.screeningState,
      latestScore: briefs.latestScore,
      latestSummary: briefs.latestSummary,
      creatorHandle: creators.handle,
      creatorId: briefs.creatorId,
      contactEmail: briefs.contactEmail,
      contactName: briefs.contactName,
      budgetRange: briefs.budgetRange,
      message: briefs.message,
      createdAt: briefs.createdAt,
    })
    .from(briefs)
    .innerJoin(creators, eq(briefs.creatorId, creators.id))
    .where(eq(briefs.id, briefId))
    .limit(1);

  const row = rows[0];
  if (!row) return null;

  const runs = await db
    .select({
      id: screeningRuns.id,
      runNumber: screeningRuns.runNumber,
      score: screeningRuns.score,
      recommendation: screeningRuns.recommendation,
      summary: screeningRuns.summary,
      result: screeningRuns.result,
      promptVersion: screeningRuns.promptVersion,
      error: screeningRuns.error,
      provider: screeningRuns.provider,
      model: screeningRuns.model,
      createdAt: screeningRuns.createdAt,
    })
    .from(screeningRuns)
    .where(eq(screeningRuns.briefId, briefId))
    .orderBy(desc(screeningRuns.runNumber));

  return {
    ...row,
    screeningRuns: runs.map((run) => ({
      ...run,
      errorReason: adminReasonFromStoredError(run.error),
    })),
  };
}

export async function deleteAdminBrief(
  db: AdminDb,
  briefId: string,
  actorUserId: string | null,
): Promise<{ ok: true } | { ok: false; code: 'not_found' }> {
  const existing = await db
    .select({ id: briefs.id })
    .from(briefs)
    .where(eq(briefs.id, briefId))
    .limit(1);
  if (!existing[0]) return { ok: false, code: 'not_found' };

  await db.insert(auditEvents).values({
    entityType: 'brief',
    entityId: briefId,
    action: 'admin_delete',
    actorType: actorUserId ? 'user' : 'system',
    actorUserId,
    metadata: {},
  });

  await db.delete(briefs).where(eq(briefs.id, briefId));
  return { ok: true };
}
