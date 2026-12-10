/**
 * Shared DB loader for creator page sections (public + demo).
 * Domain module: no Next.js imports.
 */
import { and, asc, eq } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';

import { isMissingSchemaObjectError } from '@/src/db/pg-errors';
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
import type { PlatformId, PublicCreatorPageSource } from './public-page';

export type CreatorsDb = PostgresJsDatabase<typeof schema>;

export type CreatorPageSourceRow = PublicCreatorPageSource & {
  demoTokenHash: string | null;
  demoLabel: string;
  consentStatus: string;
};

export type LoadCreatorPageSourceResult =
  | { ok: true; data: CreatorPageSourceRow }
  | { ok: false; code: 'not_found' | 'unavailable' };

/**
 * Load creator page source by handle (any visibility).
 * Missing / invalid handle → not_found.
 * Unapplied migrations (e.g. creators.currency) → unavailable (never throw).
 */
export async function loadCreatorPageSourceByHandle(
  db: CreatorsDb,
  handleRaw: string,
): Promise<LoadCreatorPageSourceResult> {
  const validated = validateHandle(handleRaw);
  if (!validated.ok) return { ok: false, code: 'not_found' };
  const handle = normaliseHandle(validated.handle);

  try {
    return await loadCreatorPageSource(db, handle);
  } catch (error) {
    if (isMissingSchemaObjectError(error)) {
      console.warn('[creators] page_source_schema_unavailable', {
        code: 'schema_unavailable',
      });
      return { ok: false, code: 'unavailable' };
    }
    throw error;
  }
}

async function loadCreatorPageSource(
  db: CreatorsDb,
  handle: string,
): Promise<LoadCreatorPageSourceResult> {
  const creatorRows = await db
    .select({
      id: creators.id,
      handle: creators.handle,
      displayName: creators.displayName,
      photoUrl: creators.photoUrl,
      bio: creators.bio,
      niche: creators.niche,
      bookMeFor: creators.bookMeFor,
      locationLabel: creators.locationLabel,
      currency: creators.currency,
      visibility: creators.visibility,
      briefsEnabled: creators.briefsEnabled,
      demoTokenHash: creators.demoTokenHash,
      demoLabel: creators.demoLabel,
      consentStatus: creators.consentStatus,
    })
    .from(creators)
    .where(eq(creators.handle, handle))
    .limit(1);

  const creator = creatorRows[0];
  if (!creator) return { ok: false, code: 'not_found' };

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

  return {
    ok: true,
    data: {
      id: creator.id,
      handle: creator.handle,
      displayName: creator.displayName,
      photoUrl: creator.photoUrl,
      bio: creator.bio,
      niche: creator.niche,
      bookMeFor: creator.bookMeFor,
      locationLabel: creator.locationLabel,
      currency: creator.currency,
      visibility: creator.visibility,
      briefsEnabled: creator.briefsEnabled,
      demoTokenHash: creator.demoTokenHash,
      demoLabel: creator.demoLabel,
      consentStatus: creator.consentStatus,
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
    },
  };
}
