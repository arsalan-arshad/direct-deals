/**
 * Page editor authorisation (docs/USER_ROLES_AND_FLOWS.md §2).
 * Domain module: no Next.js imports.
 */
import type { ResolvedRoles } from '@/src/modules/auth/roles';

export type EditCapability = {
  allowed: boolean;
  /** Human-facing reason when not allowed. */
  blockedReason?: string;
};

/**
 * Who may edit page content (bio, stats, packages, no-go, past brands).
 * - Owner: always
 * - Agency member on active roster: only when `agencyCanEdit` is true
 * - Platform admin: always
 */
export function canEditCreatorPage(input: {
  roles: ResolvedRoles;
  creatorId: string;
  /** Active agency link `agency_can_edit`, or null when no active agency / not on roster. */
  agencyCanEdit: boolean | null;
}): EditCapability {
  const { roles, creatorId, agencyCanEdit } = input;

  if (roles.isPlatformAdmin) {
    return { allowed: true };
  }

  if (roles.ownedCreatorIds.includes(creatorId)) {
    return { allowed: true };
  }

  if (roles.agencyCreatorIds.includes(creatorId)) {
    if (agencyCanEdit === true) {
      return { allowed: true };
    }
    return {
      allowed: false,
      blockedReason: 'Your agency cannot edit this page.',
    };
  }

  return {
    allowed: false,
    blockedReason: 'You cannot edit this page.',
  };
}

/** Platform admin only may change visibility / briefs_enabled (SCREENS S11 Settings). */
export function canChangeCreatorVisibility(roles: ResolvedRoles): boolean {
  return roles.isPlatformAdmin;
}
