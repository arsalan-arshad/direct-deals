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
import { agencies, creators, noGoCategories } from '../schema';

import { upsertAlexsampleCreator } from './upsert-alexsample';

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

    await upsertAlexsampleCreator(db, { agencyId: sampleAgency.id });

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

    console.log(
      'Seed complete: no-go categories + polished fictional live @alexsample only (no Book Erin).',
    );
  } finally {
    await client.end({ timeout: 5 });
  }
}

seedFictionalAlexsample().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
