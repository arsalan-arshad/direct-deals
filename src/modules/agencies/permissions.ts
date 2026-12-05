/**
 * Agency membership and admin checks (docs/USER_ROLES_AND_FLOWS.md §2).
 * Domain module: no Next.js imports.
 */
import type { ResolvedRoles } from '@/src/modules/auth/roles';

export type AgencyAccess = {
  isMember: boolean;
  isAdmin: boolean;
  role: 'admin' | 'member' | null;
};

/** Membership / admin role for one agency. Platform admin counts as admin. */
export function agencyAccessFor(
  roles: ResolvedRoles,
  agencyId: string,
): AgencyAccess {
  if (roles.isPlatformAdmin) {
    return { isMember: true, isAdmin: true, role: 'admin' };
  }
  const membership = roles.agencyMemberships.find((m) => m.agencyId === agencyId);
  if (!membership) {
    return { isMember: false, isAdmin: false, role: null };
  }
  return {
    isMember: true,
    isAdmin: membership.role === 'admin',
    role: membership.role,
  };
}

export function canManageAgencyTeam(
  roles: ResolvedRoles,
  agencyId: string,
): boolean {
  return agencyAccessFor(roles, agencyId).isAdmin;
}

export function canViewAgency(
  roles: ResolvedRoles,
  agencyId: string,
): boolean {
  return agencyAccessFor(roles, agencyId).isMember;
}

/**
 * Who may change roster link settings / end the link.
 * Agency admin (or platform admin) or the creator owner.
 */
export function canPatchAgencyCreatorLink(input: {
  roles: ResolvedRoles;
  agencyId: string;
  creatorId: string;
}): boolean {
  const { roles, agencyId, creatorId } = input;
  if (roles.isPlatformAdmin) return true;
  if (agencyAccessFor(roles, agencyId).isAdmin) return true;
  if (roles.ownedCreatorIds.includes(creatorId)) return true;
  return false;
}
