/**
 * Idempotent upsert helpers for fictional @alexsample (shared by local + prod-safe seeds).
 */
import { and, eq, inArray } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';

import type * as schema from '../schema';
import {
  agencyCreators,
  creatorNoGoCategories,
  creatorStats,
  creators,
  noGoCategories,
  packages,
  pastBrands,
  users,
} from '../schema';

import {
  ALEXSAMPLE_HANDLE,
  ALEXSAMPLE_PACKAGES,
  ALEXSAMPLE_PAST_BRANDS,
  ALEXSAMPLE_PROFILE,
  ALEXSAMPLE_PUBLIC_NO_GO_SLUGS,
  ALEXSAMPLE_STATS,
} from './alexsample-content';

type Db = PostgresJsDatabase<typeof schema>;

export async function upsertAlexsampleCreator(
  db: Db,
  input: { agencyId: string; ownerUserId?: string },
): Promise<{ creatorId: string }> {
  const [alexUser] = await db
    .insert(users)
    .values({
      email: 'alex@example.com',
      name: ALEXSAMPLE_PROFILE.displayName,
      isPlatformAdmin: false,
    })
    .onConflictDoUpdate({
      target: users.email,
      set: { name: ALEXSAMPLE_PROFILE.displayName },
    })
    .returning();

  const ownerUserId = input.ownerUserId ?? alexUser.id;

  const [alex] = await db
    .insert(creators)
    .values({
      handle: ALEXSAMPLE_HANDLE,
      displayName: ALEXSAMPLE_PROFILE.displayName,
      ownerUserId,
      bio: ALEXSAMPLE_PROFILE.bio,
      niche: ALEXSAMPLE_PROFILE.niche,
      bookMeFor: [...ALEXSAMPLE_PROFILE.bookMeFor],
      locationLabel: ALEXSAMPLE_PROFILE.locationLabel,
      currency: ALEXSAMPLE_PROFILE.currency,
      visibility: 'live',
      briefsEnabled: true,
      consentStatus: 'granted',
      photoUrl: ALEXSAMPLE_PROFILE.photoUrl,
    })
    .onConflictDoUpdate({
      target: creators.handle,
      set: {
        displayName: ALEXSAMPLE_PROFILE.displayName,
        ownerUserId,
        bio: ALEXSAMPLE_PROFILE.bio,
        niche: ALEXSAMPLE_PROFILE.niche,
        bookMeFor: [...ALEXSAMPLE_PROFILE.bookMeFor],
        locationLabel: ALEXSAMPLE_PROFILE.locationLabel,
        currency: ALEXSAMPLE_PROFILE.currency,
        visibility: 'live',
        briefsEnabled: true,
        consentStatus: 'granted',
        photoUrl: ALEXSAMPLE_PROFILE.photoUrl,
        updatedAt: new Date(),
      },
    })
    .returning();

  for (const stat of ALEXSAMPLE_STATS) {
    await db
      .insert(creatorStats)
      .values({
        creatorId: alex.id,
        platform: stat.platform,
        followerCount: stat.followerCount,
        isVisible: stat.isVisible,
        sourceNote: stat.sourceNote,
        statUpdatedAt: new Date(),
        profileUrl: stat.profileUrl,
      })
      .onConflictDoUpdate({
        target: [creatorStats.creatorId, creatorStats.platform],
        set: {
          followerCount: stat.followerCount,
          isVisible: stat.isVisible,
          sourceNote: stat.sourceNote,
          statUpdatedAt: new Date(),
          profileUrl: stat.profileUrl,
        },
      });
  }

  const existingPackages = await db
    .select({
      id: packages.id,
      title: packages.title,
      sortOrder: packages.sortOrder,
    })
    .from(packages)
    .where(eq(packages.creatorId, alex.id));

  for (const pkg of ALEXSAMPLE_PACKAGES) {
    const match =
      existingPackages.find((row) => row.title === pkg.title) ??
      existingPackages.find((row) => row.sortOrder === pkg.sortOrder);

    if (match) {
      await db
        .update(packages)
        .set({
          title: pkg.title,
          description: pkg.description,
          displayMode: pkg.displayMode,
          startingFromLabel: pkg.startingFromLabel,
          sortOrder: pkg.sortOrder,
          isActive: true,
          updatedAt: new Date(),
        })
        .where(eq(packages.id, match.id));
    } else {
      await db.insert(packages).values({
        creatorId: alex.id,
        title: pkg.title,
        description: pkg.description,
        displayMode: pkg.displayMode,
        startingFromLabel: pkg.startingFromLabel,
        sortOrder: pkg.sortOrder,
        isActive: true,
      });
    }
  }

  // Soft-deactivate leftover seed packages that no longer match the polished set.
  const keepTitles = new Set<string>(ALEXSAMPLE_PACKAGES.map((p) => p.title));
  const stale = existingPackages.filter((row) => !keepTitles.has(row.title));
  if (stale.length > 0) {
    await db
      .update(packages)
      .set({ isActive: false, updatedAt: new Date() })
      .where(
        and(
          eq(packages.creatorId, alex.id),
          inArray(
            packages.id,
            stale.map((s) => s.id),
          ),
        ),
      );
  }

  const existingBrands = await db
    .select({ id: pastBrands.id, name: pastBrands.name, sortOrder: pastBrands.sortOrder })
    .from(pastBrands)
    .where(eq(pastBrands.creatorId, alex.id));

  for (const brand of ALEXSAMPLE_PAST_BRANDS) {
    const match =
      existingBrands.find((row) => row.name === brand.name) ??
      existingBrands.find((row) => row.sortOrder === brand.sortOrder);
    if (match) {
      await db
        .update(pastBrands)
        .set({
          name: brand.name,
          linkUrl: brand.linkUrl,
          sortOrder: brand.sortOrder,
        })
        .where(eq(pastBrands.id, match.id));
    } else {
      await db.insert(pastBrands).values({
        creatorId: alex.id,
        name: brand.name,
        linkUrl: brand.linkUrl,
        sortOrder: brand.sortOrder,
      });
    }
  }

  const noGoRows = await db
    .select({ id: noGoCategories.id, slug: noGoCategories.slug })
    .from(noGoCategories)
    .where(inArray(noGoCategories.slug, [...ALEXSAMPLE_PUBLIC_NO_GO_SLUGS]));

  const existingNoGo = await db
    .select({ id: creatorNoGoCategories.id, categoryId: creatorNoGoCategories.categoryId })
    .from(creatorNoGoCategories)
    .where(eq(creatorNoGoCategories.creatorId, alex.id));

  for (const cat of noGoRows) {
    if (existingNoGo.some((row) => row.categoryId === cat.id)) continue;
    await db.insert(creatorNoGoCategories).values({
      creatorId: alex.id,
      categoryId: cat.id,
      isPublic: true,
    });
  }

  await db
    .insert(agencyCreators)
    .values({
      agencyId: input.agencyId,
      creatorId: alex.id,
      status: 'active',
      approvalMode: 'either',
      agencyCanEdit: true,
      showManagedByBadge: true,
    })
    .onConflictDoNothing();

  return { creatorId: alex.id };
}
