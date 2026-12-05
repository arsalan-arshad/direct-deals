/**
 * Decide whether a signed-in product user still needs onboarding.
 * Domain module: no Next.js imports.
 */
import type { ResolvedRoles } from '@/src/modules/auth/roles';

/**
 * New self-serve users with no creator page and no agency membership
 * must complete /onboarding. Platform admins and invited agency members skip.
 */
export function needsOnboarding(roles: ResolvedRoles | null | undefined): boolean {
  if (!roles) return true;
  if (roles.isPlatformAdmin) return false;
  if (roles.ownedCreatorIds.length > 0) return false;
  if (roles.agencyMemberships.length > 0) return false;
  return true;
}
