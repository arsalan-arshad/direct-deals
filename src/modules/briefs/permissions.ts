/**
 * Dashboard brief visibility and decision rights (DATA_MODEL.md §4).
 * Domain module: no Next.js imports.
 */
import type { ResolvedRoles } from '@/src/modules/auth/roles';

export type ApprovalMode = 'creator' | 'agency' | 'either';

export type DeciderRole = 'creator' | 'agency' | 'admin';

export type DecideCapability = {
  allowed: boolean;
  /** Set when allowed. */
  decidedByRole?: DeciderRole;
  /** Human-facing reason when not allowed (SCREENS S10). */
  blockedReason?: string;
};

/**
 * Creator IDs the user may list briefs for on `/dashboard`.
 * Always scoped to pages the user owns or is an agency member of
 * (same roster as "Your pages"). Platform admins use `/admin/briefs`.
 */
export function visibleCreatorIdsForUser(roles: ResolvedRoles): {
  creatorIds: string[];
  /** Always false for the creator dashboard inbox. */
  seeAll: boolean;
} {
  const creatorIds = [
    ...new Set([...roles.ownedCreatorIds, ...roles.agencyCreatorIds]),
  ];
  return { creatorIds, seeAll: false };
}

export function canViewCreatorBriefs(
  roles: ResolvedRoles,
  creatorId: string,
): boolean {
  // Dashboard inbox/detail: owned or agency roster only (admins → /admin/briefs).
  return (
    roles.ownedCreatorIds.includes(creatorId) ||
    roles.agencyCreatorIds.includes(creatorId)
  );
}

/**
 * Who may Accept/Decline a brief for creator C given active agency link (if any).
 */
export function canDecideBrief(input: {
  roles: ResolvedRoles;
  creatorId: string;
  /** Active agency link approval_mode, or null when no active agency. */
  approvalMode: ApprovalMode | null;
}): DecideCapability {
  const { roles, creatorId, approvalMode } = input;

  if (roles.isPlatformAdmin) {
    return { allowed: true, decidedByRole: 'admin' };
  }

  const isOwner = roles.ownedCreatorIds.includes(creatorId);
  const isAgencyMember = roles.agencyCreatorIds.includes(creatorId);

  if (!isOwner && !isAgencyMember) {
    return { allowed: false, blockedReason: 'You cannot decide this brief.' };
  }

  // No active agency: owner decides.
  if (approvalMode === null) {
    if (isOwner) {
      return { allowed: true, decidedByRole: 'creator' };
    }
    return { allowed: false, blockedReason: 'You cannot decide this brief.' };
  }

  if (approvalMode === 'creator') {
    if (isOwner) {
      return { allowed: true, decidedByRole: 'creator' };
    }
    return {
      allowed: false,
      blockedReason: 'The creator gives final approval on this page.',
    };
  }

  if (approvalMode === 'agency') {
    if (isAgencyMember) {
      return { allowed: true, decidedByRole: 'agency' };
    }
    return {
      allowed: false,
      blockedReason: 'Your agency gives final approval.',
    };
  }

  // either
  if (isOwner) {
    return { allowed: true, decidedByRole: 'creator' };
  }
  if (isAgencyMember) {
    return { allowed: true, decidedByRole: 'agency' };
  }
  return { allowed: false, blockedReason: 'You cannot decide this brief.' };
}

/** Prefer agency role when the actor is both owner and agency member under `either`. */
export function resolveDeciderRole(input: {
  roles: ResolvedRoles;
  creatorId: string;
  approvalMode: ApprovalMode | null;
  /** Optional hint from UI; ignored if not allowed. */
  preferRole?: DeciderRole;
}): DecideCapability {
  const base = canDecideBrief(input);
  if (!base.allowed || !base.decidedByRole) return base;

  if (
    input.preferRole === 'agency' &&
    input.roles.agencyCreatorIds.includes(input.creatorId) &&
    (input.approvalMode === 'agency' || input.approvalMode === 'either')
  ) {
    return { allowed: true, decidedByRole: 'agency' };
  }

  if (
    input.preferRole === 'creator' &&
    input.roles.ownedCreatorIds.includes(input.creatorId) &&
    (input.approvalMode === null ||
      input.approvalMode === 'creator' ||
      input.approvalMode === 'either')
  ) {
    return { allowed: true, decidedByRole: 'creator' };
  }

  return base;
}
