/**
 * Dashboard brief detail (SCREENS S10). Hides brand contacts until accepted.
 * Domain module: no Next.js imports.
 */
import { and, asc, desc, eq } from 'drizzle-orm';

import {
  agencies,
  agencyCreators,
  agencyMembers,
  briefClarifications,
  briefs,
  creators,
  packages,
  screeningRuns,
  users,
} from '@/src/db/schema';
import type { ResolvedRoles } from '@/src/modules/auth/roles';
import type { CreatorsDb } from '@/src/modules/creators/load-page-source';

import { budgetRangeLabel } from './budget-ranges';
import { canDecideBrief, canViewCreatorBriefs } from './permissions';
import { scoreBand, scoreBandLabel, screeningStateBadge } from './score-band';

export type DashboardBriefDetail = {
  id: string;
  creatorId: string;
  creatorDisplayName: string;
  creatorHandle: string;
  agencyName: string | null;
  brandName: string;
  brandWebsiteUrl: string;
  /** Null until accepted. */
  contactName: string | null;
  /** Null until accepted. */
  contactEmail: string | null;
  contactsHidden: boolean;
  packageTitle: string | null;
  campaignStart: string | null;
  campaignEnd: string | null;
  campaignFlexible: boolean;
  budgetRangeLabel: string;
  productUrl: string | null;
  message: string | null;
  status: 'new' | 'accepted' | 'declined';
  screeningState: string;
  latestScore: number | null;
  latestSummary: string | null;
  scoreBand: ReturnType<typeof scoreBand>;
  scoreBandLabel: string;
  screeningBadge: ReturnType<typeof screeningStateBadge>;
  internalNote: string | null;
  declineReasonCategory: string | null;
  decidedAt: string | null;
  decidedByRole: string | null;
  canDecide: boolean;
  decideBlockedReason: string | null;
  clarifications: Array<{
    position: number;
    question: string;
    answer: string | null;
  }>;
  screening: {
    runNumber: number;
    provider: string;
    recommendation: string | null;
    checks: unknown;
    deterministicChecks: unknown;
    flags: unknown;
    schemaValid: boolean;
  } | null;
  createdAt: string;
};

export type GetDashboardBriefResult =
  | { ok: true; brief: DashboardBriefDetail }
  | { ok: false; code: 'not_found' | 'forbidden' };

export async function getDashboardBriefDetail(input: {
  db: CreatorsDb;
  roles: ResolvedRoles;
  briefId: string;
}): Promise<GetDashboardBriefResult> {
  const { db, roles, briefId } = input;

  const rows = await db
    .select({
      id: briefs.id,
      creatorId: briefs.creatorId,
      creatorDisplayName: creators.displayName,
      creatorHandle: creators.handle,
      brandName: briefs.brandName,
      brandWebsiteUrl: briefs.brandWebsiteUrl,
      contactName: briefs.contactName,
      contactEmail: briefs.contactEmail,
      packageTitle: packages.title,
      campaignStart: briefs.campaignStart,
      campaignEnd: briefs.campaignEnd,
      campaignFlexible: briefs.campaignFlexible,
      budgetRange: briefs.budgetRange,
      budgetCurrency: briefs.budgetCurrency,
      productUrl: briefs.productUrl,
      message: briefs.message,
      status: briefs.status,
      screeningState: briefs.screeningState,
      latestScore: briefs.latestScore,
      latestSummary: briefs.latestSummary,
      internalNote: briefs.internalNote,
      declineReasonCategory: briefs.declineReasonCategory,
      decidedAt: briefs.decidedAt,
      decidedByRole: briefs.decidedByRole,
      createdAt: briefs.createdAt,
    })
    .from(briefs)
    .innerJoin(creators, eq(briefs.creatorId, creators.id))
    .leftJoin(packages, eq(briefs.packageId, packages.id))
    .where(eq(briefs.id, briefId))
    .limit(1);

  const row = rows[0];
  if (!row) return { ok: false, code: 'not_found' };

  if (!canViewCreatorBriefs(roles, row.creatorId)) {
    return { ok: false, code: 'forbidden' };
  }

  const activeLink = await db
    .select({
      approvalMode: agencyCreators.approvalMode,
      agencyName: agencies.name,
    })
    .from(agencyCreators)
    .innerJoin(agencies, eq(agencyCreators.agencyId, agencies.id))
    .where(
      and(
        eq(agencyCreators.creatorId, row.creatorId),
        eq(agencyCreators.status, 'active'),
      ),
    )
    .limit(1);

  const active = activeLink[0] ?? null;
  const approvalMode = active?.approvalMode ?? null;
  const decide = canDecideBrief({
    roles,
    creatorId: row.creatorId,
    approvalMode,
  });

  const clarifications = await db
    .select({
      position: briefClarifications.position,
      question: briefClarifications.question,
      answer: briefClarifications.answer,
    })
    .from(briefClarifications)
    .where(eq(briefClarifications.briefId, briefId))
    .orderBy(asc(briefClarifications.position));

  const runRows = await db
    .select({
      runNumber: screeningRuns.runNumber,
      provider: screeningRuns.provider,
      recommendation: screeningRuns.recommendation,
      result: screeningRuns.result,
      deterministicChecks: screeningRuns.deterministicChecks,
      schemaValid: screeningRuns.schemaValid,
    })
    .from(screeningRuns)
    .where(eq(screeningRuns.briefId, briefId))
    .orderBy(desc(screeningRuns.runNumber))
    .limit(1);

  const run = runRows[0] ?? null;
  const resultJson =
    run?.result && typeof run.result === 'object' ? run.result : null;
  const flags =
    resultJson &&
    'flags' in resultJson &&
    Array.isArray((resultJson as { flags?: unknown }).flags)
      ? (resultJson as { flags: unknown }).flags
      : null;
  const checks =
    resultJson && 'checks' in resultJson
      ? (resultJson as { checks: unknown }).checks
      : null;

  const accepted = row.status === 'accepted';
  const band = scoreBand(row.latestScore);

  return {
    ok: true,
    brief: {
      id: row.id,
      creatorId: row.creatorId,
      creatorDisplayName: row.creatorDisplayName,
      creatorHandle: row.creatorHandle,
      agencyName: active?.agencyName ?? null,
      brandName: row.brandName,
      brandWebsiteUrl: row.brandWebsiteUrl,
      contactName: accepted ? row.contactName : null,
      contactEmail: accepted ? row.contactEmail : null,
      contactsHidden: !accepted,
      packageTitle: row.packageTitle,
      campaignStart: row.campaignStart,
      campaignEnd: row.campaignEnd,
      campaignFlexible: row.campaignFlexible,
      budgetRangeLabel: budgetRangeLabel(row.budgetRange, row.budgetCurrency),
      productUrl: row.productUrl,
      message: row.message,
      status: row.status,
      screeningState: row.screeningState,
      latestScore: row.latestScore,
      latestSummary: row.latestSummary,
      scoreBand: band,
      scoreBandLabel: scoreBandLabel(band),
      screeningBadge: screeningStateBadge(row.screeningState),
      internalNote: row.internalNote,
      declineReasonCategory: row.declineReasonCategory,
      decidedAt: row.decidedAt?.toISOString() ?? null,
      decidedByRole: row.decidedByRole,
      canDecide: decide.allowed && row.status === 'new',
      decideBlockedReason:
        row.status !== 'new'
          ? null
          : decide.allowed
            ? null
            : (decide.blockedReason ?? 'You cannot decide this brief.'),
      clarifications: clarifications.map((c) => ({
        position: c.position,
        question: c.question,
        answer: c.answer,
      })),
      screening: run
        ? {
            runNumber: run.runNumber,
            provider: run.provider,
            recommendation: run.recommendation,
            checks,
            deterministicChecks: run.deterministicChecks,
            flags,
            schemaValid: run.schemaValid,
          }
        : null,
      createdAt: row.createdAt.toISOString(),
    },
  };
}

/** Owner (+ optional agency contacts) for intro / new-brief emails. */
export async function loadIntroContacts(
  db: CreatorsDb,
  creatorId: string,
): Promise<{
  creatorDisplayName: string;
  owner: { name: string | null; email: string } | null;
  agencyName: string | null;
  agencyMembers: Array<{ name: string | null; email: string }>;
}> {
  const creatorRows = await db
    .select({
      displayName: creators.displayName,
      ownerUserId: creators.ownerUserId,
    })
    .from(creators)
    .where(eq(creators.id, creatorId))
    .limit(1);

  const creator = creatorRows[0];
  if (!creator) {
    return {
      creatorDisplayName: 'Creator',
      owner: null,
      agencyName: null,
      agencyMembers: [],
    };
  }

  let owner: { name: string | null; email: string } | null = null;
  if (creator.ownerUserId) {
    const ownerRows = await db
      .select({ name: users.name, email: users.email })
      .from(users)
      .where(eq(users.id, creator.ownerUserId))
      .limit(1);
    owner = ownerRows[0] ?? null;
  }

  const activeLink = await db
    .select({
      agencyId: agencyCreators.agencyId,
      agencyName: agencies.name,
    })
    .from(agencyCreators)
    .innerJoin(agencies, eq(agencyCreators.agencyId, agencies.id))
    .where(
      and(
        eq(agencyCreators.creatorId, creatorId),
        eq(agencyCreators.status, 'active'),
      ),
    )
    .limit(1);

  const active = activeLink[0] ?? null;
  let memberContacts: Array<{ name: string | null; email: string }> = [];

  if (active) {
    memberContacts = await db
      .select({
        name: users.name,
        email: users.email,
      })
      .from(agencyMembers)
      .innerJoin(users, eq(agencyMembers.userId, users.id))
      .where(eq(agencyMembers.agencyId, active.agencyId));
  }

  return {
    creatorDisplayName: creator.displayName,
    owner,
    agencyName: active?.agencyName ?? null,
    agencyMembers: memberContacts,
  };
}
