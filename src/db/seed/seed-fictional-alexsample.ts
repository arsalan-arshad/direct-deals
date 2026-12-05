/**
 * Production-safe fictional seed: shared no-go categories + live @alexsample only.
 * Does NOT seed Book Erin, @jordandemo, Atarimae, or fictional briefs.
 *
 * Usage (never against prod unless Arsalan approved):
 *   DATABASE_URL=… pnpm db:seed:alexsample
 *
 * See src/db/seed/README.md and docs/RAILWAY_MIGRATE.md.
 */
import { config as loadEnv } from 'dotenv';
import { eq } from 'drizzle-orm';

import { createDb } from '../client';
import {
  agencies,
  agencyCreators,
  creatorNoGoCategories,
  creatorStats,
  creators,
  noGoCategories,
  packages,
  pastBrands,
  users,
} from '../schema';

loadEnv({ path: '.env.local' });
loadEnv();

function requireDatabaseUrl(): string {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error('DATABASE_URL is required for seeding');
  }
  return url;
}

const NO_GO_SEED = [
  {
    slug: 'alcohol',
    label: 'Alcohol',
    keywords: ['beer', 'wine', 'spirits', 'brewery', 'liquor'],
  },
  {
    slug: 'gambling',
    label: 'Gambling',
    keywords: ['casino', 'betting', 'sportsbook', 'poker'],
  },
  {
    slug: 'crypto',
    label: 'Crypto',
    keywords: ['crypto', 'cryptocurrency', 'nft', 'bitcoin'],
  },
  {
    slug: 'tobacco',
    label: 'Tobacco / vaping',
    keywords: ['tobacco', 'vape', 'nicotine'],
  },
  {
    slug: 'adult',
    label: 'Adult content',
    keywords: ['adult', 'nsfw'],
  },
  {
    slug: 'weapons',
    label: 'Weapons',
    keywords: ['firearms', 'guns'],
  },
  {
    slug: 'political',
    label: 'Political campaigns',
    keywords: ['election', 'ballot', 'political party', 'political campaign'],
  },
] as const;

async function seedFictionalAlexsample() {
  const { db, client } = createDb(requireDatabaseUrl());

  try {
    for (const row of NO_GO_SEED) {
      await db
        .insert(noGoCategories)
        .values({
          slug: row.slug,
          label: row.label,
          keywords: [...row.keywords],
        })
        .onConflictDoUpdate({
          target: noGoCategories.slug,
          set: { label: row.label, keywords: [...row.keywords] },
        });
    }

    const [sampleAgency] = await db
      .insert(agencies)
      .values({
        name: 'Sample Talent',
        slug: 'sample-talent',
        websiteUrl: 'https://sample-talent.example',
      })
      .onConflictDoUpdate({
        target: agencies.slug,
        set: { name: 'Sample Talent', websiteUrl: 'https://sample-talent.example' },
      })
      .returning();

    const [alexUser] = await db
      .insert(users)
      .values({
        email: 'alex@example.com',
        name: 'Alex Sample',
        isPlatformAdmin: false,
      })
      .onConflictDoUpdate({
        target: users.email,
        set: { name: 'Alex Sample' },
      })
      .returning();

    const [alex] = await db
      .insert(creators)
      .values({
        handle: 'alexsample',
        displayName: 'Alex Sample',
        ownerUserId: alexUser.id,
        bio: 'Fictional lifestyle creator for local development and tests.',
        bookMeFor: ['Reels', 'Stories', 'Events'],
        locationLabel: 'Example City',
        visibility: 'live',
        briefsEnabled: true,
        consentStatus: 'granted',
        photoUrl: '/brand/logo-mark.svg',
      })
      .onConflictDoUpdate({
        target: creators.handle,
        set: {
          displayName: 'Alex Sample',
          ownerUserId: alexUser.id,
          bio: 'Fictional lifestyle creator for local development and tests.',
          bookMeFor: ['Reels', 'Stories', 'Events'],
          locationLabel: 'Example City',
          visibility: 'live',
          briefsEnabled: true,
          consentStatus: 'granted',
          photoUrl: '/brand/logo-mark.svg',
        },
      })
      .returning();

    await db
      .insert(creatorStats)
      .values([
        {
          creatorId: alex.id,
          platform: 'instagram',
          followerCount: 12_500,
          isVisible: true,
          sourceNote: 'fictional seed — not a real account',
          statUpdatedAt: new Date(),
          profileUrl: 'https://instagram.example/alexsample',
        },
        {
          creatorId: alex.id,
          platform: 'tiktok',
          followerCount: 8_200,
          isVisible: true,
          sourceNote: 'fictional seed — not a real account',
          statUpdatedAt: new Date(),
        },
      ])
      .onConflictDoNothing();

    const existingAlexPackages = await db
      .select({ id: packages.id })
      .from(packages)
      .where(eq(packages.creatorId, alex.id));
    if (existingAlexPackages.length === 0) {
      await db.insert(packages).values([
        {
          creatorId: alex.id,
          title: '1 Reel + 3 Stories',
          description: 'Fictional package for seed briefs.',
          displayMode: 'starting_from',
          startingFromLabel: 'AUD 1,500',
          sortOrder: 0,
        },
        {
          creatorId: alex.id,
          title: 'Event hosting',
          description: 'Fictional event appearance package.',
          displayMode: 'request_quote',
          sortOrder: 1,
        },
        {
          creatorId: alex.id,
          title: '3-month ambassador',
          description: 'Fictional longer retainer package.',
          displayMode: 'request_quote',
          sortOrder: 2,
        },
      ]);
    }

    const existingAlexBrands = await db
      .select({ id: pastBrands.id })
      .from(pastBrands)
      .where(eq(pastBrands.creatorId, alex.id));
    if (existingAlexBrands.length === 0) {
      await db.insert(pastBrands).values([
        {
          creatorId: alex.id,
          name: 'Example Tea Co',
          linkUrl: 'https://tea.example',
          sortOrder: 0,
        },
        {
          creatorId: alex.id,
          name: 'Harbour Swim Co',
          linkUrl: 'https://harbourswim.example',
          sortOrder: 1,
        },
      ]);
    }

    const alcohol = await db
      .select({ id: noGoCategories.id })
      .from(noGoCategories)
      .where(eq(noGoCategories.slug, 'alcohol'))
      .limit(1);
    const gambling = await db
      .select({ id: noGoCategories.id })
      .from(noGoCategories)
      .where(eq(noGoCategories.slug, 'gambling'))
      .limit(1);
    const existingAlexNoGo = await db
      .select({ id: creatorNoGoCategories.id })
      .from(creatorNoGoCategories)
      .where(eq(creatorNoGoCategories.creatorId, alex.id));
    if (existingAlexNoGo.length === 0 && alcohol[0] && gambling[0]) {
      await db.insert(creatorNoGoCategories).values([
        {
          creatorId: alex.id,
          categoryId: alcohol[0].id,
          isPublic: true,
        },
        {
          creatorId: alex.id,
          categoryId: gambling[0].id,
          isPublic: true,
        },
      ]);
    }

    await db
      .insert(agencyCreators)
      .values({
        agencyId: sampleAgency.id,
        creatorId: alex.id,
        status: 'active',
        approvalMode: 'either',
        agencyCanEdit: true,
        showManagedByBadge: true,
      })
      .onConflictDoNothing();

    // Guard: refuse if this script accidentally grew Book Erin / real-person demo rows.
    const forbidden = await db
      .select({ handle: creators.handle })
      .from(creators)
      .where(eq(creators.handle, 'erinvholland'))
      .limit(1);
    if (forbidden.length > 0) {
      console.log(
        'Note: erinvholland already exists in DB (not created by this script). This seed did not modify it.',
      );
    }

    console.log('Seed complete: no-go categories + fictional live @alexsample only (no Book Erin).');
  } finally {
    await client.end({ timeout: 5 });
  }
}

seedFictionalAlexsample().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
