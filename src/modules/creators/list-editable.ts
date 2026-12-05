/**
 * Creators the signed-in user may open in the page editor.
 * Domain module: no Next.js imports.
 */
import { and, eq, inArray } from 'drizzle-orm';

import { agencyCreators, creators } from '@/src/db/schema';
import type { ResolvedRoles } from '@/src/modules/auth/roles';

import { canEditCreatorPage } from './edit-permissions';
import type { CreatorsDb } from './load-page-source';

export type EditableCreator = {
  id: string;
  displayName: string;
  handle: string;
  visibility: string;
};

export async function listEditableCreators(input: {
  db: CreatorsDb;
  roles: ResolvedRoles;
}): Promise<EditableCreator[]> {
  const { db, roles } = input;

  let rows: Array<{
    id: string;
    displayName: string;
    handle: string;
    visibility: string;
  }>;

  if (roles.isPlatformAdmin) {
    rows = await db
      .select({
        id: creators.id,
        displayName: creators.displayName,
        handle: creators.handle,
        visibility: creators.visibility,
      })
      .from(creators);
  } else {
    const creatorIds = [
      ...new Set([...roles.ownedCreatorIds, ...roles.agencyCreatorIds]),
    ];
    if (creatorIds.length === 0) return [];
    rows = await db
      .select({
        id: creators.id,
        displayName: creators.displayName,
        handle: creators.handle,
        visibility: creators.visibility,
      })
      .from(creators)
      .where(inArray(creators.id, creatorIds));
  }

  const agencyIds = roles.agencyMemberships.map((m) => m.agencyId);
  const canEditFlags = new Map<string, boolean | null>();

  if (agencyIds.length > 0 && roles.agencyCreatorIds.length > 0) {
    const links = await db
      .select({
        creatorId: agencyCreators.creatorId,
        agencyId: agencyCreators.agencyId,
        agencyCanEdit: agencyCreators.agencyCanEdit,
      })
      .from(agencyCreators)
      .where(
        and(
          inArray(agencyCreators.creatorId, roles.agencyCreatorIds),
          eq(agencyCreators.status, 'active'),
        ),
      );

    for (const link of links) {
      if (!agencyIds.includes(link.agencyId)) continue;
      canEditFlags.set(link.creatorId, link.agencyCanEdit);
    }
  }

  return rows
    .filter((row) =>
      canEditCreatorPage({
        roles,
        creatorId: row.id,
        agencyCanEdit: canEditFlags.get(row.id) ?? null,
      }).allowed,
    )
    .sort((a, b) => a.displayName.localeCompare(b.displayName));
}
