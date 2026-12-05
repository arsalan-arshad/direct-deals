/**
 * Role resolution for signed-in product users (docs/USER_ROLES_AND_FLOWS.md).
 * Domain module: no Next.js imports.
 */
import { and, eq, inArray } from 'drizzle-orm';

import { agencyCreators, agencyMembers, creators, users } from '@/src/db/schema';

import type { AuthDb } from './invite';

export type AgencyMembership = {
  agencyId: string;
  role: 'admin' | 'member';
};

export type ResolvedRoles = {
  productUserId: string;
  email: string;
  name: string | null;
  isPlatformAdmin: boolean;
  /** Creators this user owns (`creators.owner_user_id`). */
  ownedCreatorIds: string[];
  agencyMemberships: AgencyMembership[];
  /** Creators on active agency roster for any of this user's agencies. */
  agencyCreatorIds: string[];
};

/**
 * Load product user + creator ownership + agency memberships.
 * Returns null if no product user row exists yet.
 */
export async function resolveRolesForProductUser(
  db: AuthDb,
  productUserId: string,
): Promise<ResolvedRoles | null> {
  const userRows = await db
    .select({
      id: users.id,
      email: users.email,
      name: users.name,
      isPlatformAdmin: users.isPlatformAdmin,
    })
    .from(users)
    .where(eq(users.id, productUserId))
    .limit(1);

  const user = userRows[0];
  if (!user) return null;

  const owned = await db
    .select({ id: creators.id })
    .from(creators)
    .where(eq(creators.ownerUserId, productUserId));

  const memberships = await db
    .select({
      agencyId: agencyMembers.agencyId,
      role: agencyMembers.role,
    })
    .from(agencyMembers)
    .where(eq(agencyMembers.userId, productUserId));

  const agencyIds = memberships.map((m) => m.agencyId);
  let agencyCreatorIds: string[] = [];

  if (agencyIds.length > 0) {
    const roster = await db
      .select({ creatorId: agencyCreators.creatorId })
      .from(agencyCreators)
      .where(
        and(
          inArray(agencyCreators.agencyId, agencyIds),
          eq(agencyCreators.status, 'active'),
        ),
      );
    agencyCreatorIds = [...new Set(roster.map((r) => r.creatorId))];
  }

  return {
    productUserId: user.id,
    email: user.email,
    name: user.name,
    isPlatformAdmin: user.isPlatformAdmin,
    ownedCreatorIds: owned.map((r) => r.id),
    agencyMemberships: memberships,
    agencyCreatorIds,
  };
}
