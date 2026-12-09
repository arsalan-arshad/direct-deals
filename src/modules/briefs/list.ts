/**
 * Dashboard briefs list (SCREENS S9). Domain module: no Next.js imports.
 */
import { and, asc, desc, eq, inArray, sql, type SQL } from 'drizzle-orm';

import {
  agencyCreators,
  briefs,
  creators,
  packages,
} from '@/src/db/schema';
import type { ResolvedRoles } from '@/src/modules/auth/roles';
import type { CreatorsDb } from '@/src/modules/creators/load-page-source';

import { budgetRangeLabel } from './budget-ranges';
import type { BriefsListQuery } from './dashboard-schema';
import { canViewCreatorBriefs, visibleCreatorIdsForUser } from './permissions';
import { scoreBand, screeningStateBadge } from './score-band';

export type DashboardBriefListItem = {
  id: string;
  creatorId: string;
  creatorDisplayName: string;
  creatorHandle: string;
  brandName: string;
  packageTitle: string | null;
  budgetRangeLabel: string;
  status: 'new' | 'accepted' | 'declined';
  screeningState: string;
  latestScore: number | null;
  latestSummary: string | null;
  scoreBand: ReturnType<typeof scoreBand>;
  screeningBadge: ReturnType<typeof screeningStateBadge>;
  createdAt: string;
};

export type ListDashboardBriefsResult =
  | { ok: true; items: DashboardBriefListItem[]; showCreatorFilter: boolean }
  | { ok: false; code: 'forbidden' };

export async function listDashboardBriefs(input: {
  db: CreatorsDb;
  roles: ResolvedRoles;
  query: BriefsListQuery;
}): Promise<ListDashboardBriefsResult> {
  const { db, roles, query } = input;
  const visibility = visibleCreatorIdsForUser(roles);

  if (!visibility.seeAll && visibility.creatorIds.length === 0) {
    return { ok: true, items: [], showCreatorFilter: false };
  }

  if (query.creatorId && !canViewCreatorBriefs(roles, query.creatorId)) {
    return { ok: false, code: 'forbidden' };
  }

  const conditions: SQL[] = [];

  if (query.creatorId) {
    conditions.push(eq(briefs.creatorId, query.creatorId));
  } else if (!visibility.seeAll) {
    conditions.push(inArray(briefs.creatorId, visibility.creatorIds));
  }

  if (query.status !== 'all') {
    conditions.push(eq(briefs.status, query.status));
  }

  const where = conditions.length > 0 ? and(...conditions) : undefined;

  let orderBy;
  switch (query.sort) {
    case 'oldest':
      orderBy = asc(briefs.createdAt);
      break;
    case 'score_desc':
      orderBy = sql`${briefs.latestScore} DESC NULLS LAST`;
      break;
    case 'score_asc':
      orderBy = sql`${briefs.latestScore} ASC NULLS LAST`;
      break;
    case 'newest':
    default:
      orderBy = desc(briefs.createdAt);
      break;
  }

  const rows = await db
    .select({
      id: briefs.id,
      creatorId: briefs.creatorId,
      creatorDisplayName: creators.displayName,
      creatorHandle: creators.handle,
      brandName: briefs.brandName,
      packageTitle: packages.title,
      budgetRange: briefs.budgetRange,
      budgetCurrency: briefs.budgetCurrency,
      status: briefs.status,
      screeningState: briefs.screeningState,
      latestScore: briefs.latestScore,
      latestSummary: briefs.latestSummary,
      createdAt: briefs.createdAt,
    })
    .from(briefs)
    .innerJoin(creators, eq(briefs.creatorId, creators.id))
    .leftJoin(packages, eq(briefs.packageId, packages.id))
    .where(where)
    .orderBy(orderBy)
    .limit(200);

  const showCreatorFilter =
    roles.agencyCreatorIds.length > 0 || roles.ownedCreatorIds.length > 1;

  return {
    ok: true,
    showCreatorFilter,
    items: rows.map((row) => ({
      id: row.id,
      creatorId: row.creatorId,
      creatorDisplayName: row.creatorDisplayName,
      creatorHandle: row.creatorHandle,
      brandName: row.brandName,
      packageTitle: row.packageTitle,
      budgetRangeLabel: budgetRangeLabel(row.budgetRange, row.budgetCurrency),
      status: row.status,
      screeningState: row.screeningState,
      latestScore: row.latestScore,
      latestSummary: row.latestSummary,
      scoreBand: scoreBand(row.latestScore),
      screeningBadge: screeningStateBadge(row.screeningState),
      createdAt: row.createdAt.toISOString(),
    })),
  };
}

/** Creators available for the dashboard filter dropdown. */
export async function listFilterCreators(input: {
  db: CreatorsDb;
  roles: ResolvedRoles;
}): Promise<Array<{ id: string; displayName: string; handle: string }>> {
  const { db, roles } = input;
  const visibility = visibleCreatorIdsForUser(roles);

  if (!visibility.seeAll && visibility.creatorIds.length === 0) {
    return [];
  }

  const rows = await db
    .select({
      id: creators.id,
      displayName: creators.displayName,
      handle: creators.handle,
    })
    .from(creators)
    .where(
      visibility.seeAll
        ? undefined
        : inArray(creators.id, visibility.creatorIds),
    )
    .orderBy(asc(creators.displayName))
    .limit(100);

  return rows;
}

/** Load active approval_mode for a creator (null when no active agency). */
export async function getActiveApprovalMode(
  db: CreatorsDb,
  creatorId: string,
): Promise<'creator' | 'agency' | 'either' | null> {
  const rows = await db
    .select({ approvalMode: agencyCreators.approvalMode })
    .from(agencyCreators)
    .where(
      and(
        eq(agencyCreators.creatorId, creatorId),
        eq(agencyCreators.status, 'active'),
      ),
    )
    .limit(1);
  return rows[0]?.approvalMode ?? null;
}
