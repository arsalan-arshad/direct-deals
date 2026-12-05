/**
 * Load a publicly routable creator page by handle.
 * Domain module: no Next.js imports. Callers pass a Drizzle db instance.
 */
import { and, asc, eq } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';

import type * as schema from '@/src/db/schema';
import {
  agencies,
  agencyCreators,
  creatorNoGoCategories,
  creatorStats,
  creators,
  noGoCategories,
  packages,
  pastBrands,
} from '@/src/db/schema';

import { normaliseHandle, validateHandle } from './handles';
import {
  buildPublicCreatorPageView,
  type PlatformId,
  type PublicCreatorPageView,
} from './public-page';

export type CreatorsDb = PostgresJsDatabase<typeof schema>;

/**
 * Returns the public page view for a live/unlisted creator, or null
 * (unknown handle, invalid handle, draft, or demo_private).
 */
export async function getPublicCreatorPageByHandle(
  db: CreatorsDb,
  handleRaw: string,
): Promise<PublicCreatorPageView | null> {
  const validated = validateHandle(handleRaw);
  if (!validated.ok) return null;
  const handle = normaliseHandle(validated.handle);

  const creatorRows = await db
    .select({
      id: creators.id,
      handle: creators.handle,
      displayName: creators.displayName,
      photoUrl: creators.photoUrl,
      bio: creators.bio,
      bookMeFor: creators.bookMeFor,
      locationLabel: creators.locationLabel,
      visibility: creators.visibility,
      briefsEnabled: creators.briefsEnabled,
    })
    .from(creators)
    .where(eq(creators.handle, handle))
    .limit(1);

  const creator = creatorRows[0];
  if (!creator) return null;

  const [statsRows, brandRows, packageRows, noGoRows, agencyRows] = await Promise.all([
    db
      .select({
        platform: creatorStats.platform,
        followerCount: creatorStats.followerCount,
        isVisible: creatorStats.isVisible,
        profileUrl: creatorStats.profileUrl,
        statUpdatedAt: creatorStats.statUpdatedAt,
      })
      .from(creatorStats)
      .where(eq(creatorStats.creatorId, creator.id)),
    db
      .select({
        name: pastBrands.name,
        logoUrl: pastBrands.logoUrl,
        linkUrl: pastBrands.linkUrl,
        sortOrder: pastBrands.sortOrder,
      })
      .from(pastBrands)
      .where(eq(pastBrands.creatorId, creator.id))
      .orderBy(asc(pastBrands.sortOrder)),
    db
      .select({
        id: packages.id,
        title: packages.title,
        description: packages.description,
        displayMode: packages.displayMode,
        startingFromLabel: packages.startingFromLabel,
        isActive: packages.isActive,
        sortOrder: packages.sortOrder,
      })
      .from(packages)
      .where(and(eq(packages.creatorId, creator.id), eq(packages.isActive, true)))
      .orderBy(asc(packages.sortOrder)),
    db
      .select({
        label: noGoCategories.label,
        customLabel: creatorNoGoCategories.customLabel,
      })
      .from(creatorNoGoCategories)
      .leftJoin(noGoCategories, eq(creatorNoGoCategories.categoryId, noGoCategories.id))
      .where(
        and(
          eq(creatorNoGoCategories.creatorId, creator.id),
          eq(creatorNoGoCategories.isPublic, true),
        ),
      ),
    db
      .select({
        name: agencies.name,
        websiteUrl: agencies.websiteUrl,
        showManagedByBadge: agencyCreators.showManagedByBadge,
      })
      .from(agencyCreators)
      .innerJoin(agencies, eq(agencyCreators.agencyId, agencies.id))
      .where(
        and(eq(agencyCreators.creatorId, creator.id), eq(agencyCreators.status, 'active')),
      )
      .limit(1),
  ]);

  const noGoLabels = noGoRows
    .map((row) => (row.customLabel?.trim() ? row.customLabel.trim() : (row.label ?? '').trim()))
    .filter((label) => label.length > 0);

  const agencyRow = agencyRows[0];
  const managedBy =
    agencyRow && agencyRow.showManagedByBadge
      ? { name: agencyRow.name, websiteUrl: agencyRow.websiteUrl }
      : null;

  return buildPublicCreatorPageView({
    id: creator.id,
    handle: creator.handle,
    displayName: creator.displayName,
    photoUrl: creator.photoUrl,
    bio: creator.bio,
    bookMeFor: creator.bookMeFor,
    locationLabel: creator.locationLabel,
    visibility: creator.visibility,
    briefsEnabled: creator.briefsEnabled,
    managedBy,
    stats: statsRows.map((s) => ({
      platform: s.platform as PlatformId,
      followerCount: s.followerCount,
      isVisible: s.isVisible,
      profileUrl: s.profileUrl,
      statUpdatedAt: s.statUpdatedAt,
    })),
    pastBrands: brandRows,
    packages: packageRows.map((p) => ({
      ...p,
      displayMode: p.displayMode as 'starting_from' | 'request_quote',
    })),
    noGoLabels,
  });
}
