/**
 * Agency overview payload for S12 (docs/SCREENS.md, API_ROUTES §6).
 * Domain module: no Next.js imports.
 */
import { and, eq, inArray, sql } from 'drizzle-orm';

import {
  agencies,
  agencyCreators,
  agencyMembers,
  briefs,
  creators,
  users,
} from '@/src/db/schema';
import type { ResolvedRoles } from '@/src/modules/auth/roles';
import type { CreatorsDb } from '@/src/modules/creators/load-page-source';

import { canViewAgency } from './permissions';

export type AgencyRosterItem = {
  creatorId: string;
  displayName: string;
  handle: string;
  status: 'invited' | 'active' | 'ended';
  approvalMode: 'creator' | 'agency' | 'either';
  agencyCanEdit: boolean;
  showManagedByBadge: boolean;
  newBriefCount: number;
  canEditPage: boolean;
};

export type AgencyTeamMember = {
  userId: string;
  name: string | null;
  /** Masked for non-admins? MVP shows email to members (team needs it). */
  email: string;
  role: 'admin' | 'member';
};

export type AgencyOverview = {
  id: string;
  name: string;
  slug: string;
  websiteUrl: string | null;
  logoUrl: string | null;
  viewerRole: 'admin' | 'member';
  canManageTeam: boolean;
  roster: AgencyRosterItem[];
  team: AgencyTeamMember[];
};

export type GetAgencyResult =
  | { ok: true; data: AgencyOverview }
  | { ok: false; code: 'not_found' | 'forbidden' };

export async function getAgencyOverview(input: {
  db: CreatorsDb;
  roles: ResolvedRoles;
  agencyId: string;
}): Promise<GetAgencyResult> {
  const { db, roles, agencyId } = input;

  if (!canViewAgency(roles, agencyId) && !roles.isPlatformAdmin) {
    // Platform admin already true in canViewAgency; keep explicit.
    return { ok: false, code: 'forbidden' };
  }

  const agencyRows = await db
    .select({
      id: agencies.id,
      name: agencies.name,
      slug: agencies.slug,
      websiteUrl: agencies.websiteUrl,
      logoUrl: agencies.logoUrl,
    })
    .from(agencies)
    .where(eq(agencies.id, agencyId))
    .limit(1);

  const agency = agencyRows[0];
  if (!agency) {
    return { ok: false, code: 'not_found' };
  }

  if (!canViewAgency(roles, agencyId)) {
    return { ok: false, code: 'forbidden' };
  }

  const membership = roles.agencyMemberships.find((m) => m.agencyId === agencyId);
  const viewerRole: 'admin' | 'member' =
    roles.isPlatformAdmin || membership?.role === 'admin' ? 'admin' : 'member';
  const canManageTeam = viewerRole === 'admin';

  const [rosterRows, teamRows] = await Promise.all([
    db
      .select({
        creatorId: agencyCreators.creatorId,
        displayName: creators.displayName,
        handle: creators.handle,
        status: agencyCreators.status,
        approvalMode: agencyCreators.approvalMode,
        agencyCanEdit: agencyCreators.agencyCanEdit,
        showManagedByBadge: agencyCreators.showManagedByBadge,
      })
      .from(agencyCreators)
      .innerJoin(creators, eq(agencyCreators.creatorId, creators.id))
      .where(eq(agencyCreators.agencyId, agencyId)),
    db
      .select({
        userId: agencyMembers.userId,
        name: users.name,
        email: users.email,
        role: agencyMembers.role,
      })
      .from(agencyMembers)
      .innerJoin(users, eq(agencyMembers.userId, users.id))
      .where(eq(agencyMembers.agencyId, agencyId)),
  ]);

  const activeCreatorIds = rosterRows
    .filter((r) => r.status === 'active')
    .map((r) => r.creatorId);

  const newBriefCounts = new Map<string, number>();
  if (activeCreatorIds.length > 0) {
    const counts = await db
      .select({
        creatorId: briefs.creatorId,
        count: sql<number>`count(*)::int`,
      })
      .from(briefs)
      .where(
        and(
          inArray(briefs.creatorId, activeCreatorIds),
          eq(briefs.status, 'new'),
        ),
      )
      .groupBy(briefs.creatorId);

    for (const row of counts) {
      newBriefCounts.set(row.creatorId, Number(row.count));
    }
  }

  const roster: AgencyRosterItem[] = rosterRows
    .filter((r) => r.status !== 'ended')
    .map((r) => ({
      creatorId: r.creatorId,
      displayName: r.displayName,
      handle: r.handle,
      status: r.status,
      approvalMode: r.approvalMode,
      agencyCanEdit: r.agencyCanEdit,
      showManagedByBadge: r.showManagedByBadge,
      newBriefCount:
        r.status === 'active' ? (newBriefCounts.get(r.creatorId) ?? 0) : 0,
      canEditPage: r.status === 'active' && r.agencyCanEdit,
    }))
    .sort((a, b) => a.displayName.localeCompare(b.displayName));

  const team: AgencyTeamMember[] = teamRows
    .map((m) => ({
      userId: m.userId,
      name: m.name,
      email: m.email,
      role: m.role,
    }))
    .sort((a, b) => {
      if (a.role !== b.role) return a.role === 'admin' ? -1 : 1;
      return (a.name ?? a.email).localeCompare(b.name ?? b.email);
    });

  return {
    ok: true,
    data: {
      id: agency.id,
      name: agency.name,
      slug: agency.slug,
      websiteUrl: agency.websiteUrl,
      logoUrl: agency.logoUrl,
      viewerRole,
      canManageTeam,
      roster,
      team,
    },
  };
}

/**
 * Pick the agency to show on `/dashboard/agency` for this user.
 * Prefers an admin membership; otherwise first membership; optional override.
 */
export function resolveAgencyIdForViewer(
  roles: ResolvedRoles,
  preferredAgencyId?: string | null,
): string | null {
  if (preferredAgencyId) {
    if (
      roles.isPlatformAdmin ||
      roles.agencyMemberships.some((m) => m.agencyId === preferredAgencyId)
    ) {
      return preferredAgencyId;
    }
    return null;
  }

  const admin = roles.agencyMemberships.find((m) => m.role === 'admin');
  if (admin) return admin.agencyId;
  return roles.agencyMemberships[0]?.agencyId ?? null;
}

/** Pending roster invites for creators the user owns. */
export async function listPendingCreatorInvites(input: {
  db: CreatorsDb;
  roles: ResolvedRoles;
}): Promise<
  Array<{
    agencyId: string;
    agencyName: string;
    creatorId: string;
    creatorHandle: string;
    creatorDisplayName: string;
  }>
> {
  const { db, roles } = input;
  if (roles.ownedCreatorIds.length === 0) return [];

  const rows = await db
    .select({
      agencyId: agencyCreators.agencyId,
      agencyName: agencies.name,
      creatorId: agencyCreators.creatorId,
      creatorHandle: creators.handle,
      creatorDisplayName: creators.displayName,
    })
    .from(agencyCreators)
    .innerJoin(agencies, eq(agencyCreators.agencyId, agencies.id))
    .innerJoin(creators, eq(agencyCreators.creatorId, creators.id))
    .where(
      and(
        inArray(agencyCreators.creatorId, roles.ownedCreatorIds),
        eq(agencyCreators.status, 'invited'),
      ),
    );

  return rows;
}
