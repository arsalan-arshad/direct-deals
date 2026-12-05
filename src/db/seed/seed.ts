/**
 * Dev/seed data for Direct Deals.
 * Rules: docs/DEMO_PAGES.md, src/db/seed/README.md, ADR-013.
 * Never seed guessed follower counts or real private contacts.
 *
 * Usage: DATABASE_URL=… pnpm db:seed
 * Prints the Book Erin demo URL once to the console (token not committed).
 */
import { createHash, randomBytes } from 'node:crypto';

import { config as loadEnv } from 'dotenv';
import { eq } from 'drizzle-orm';

import { createDb } from '../client';
import {
  agencies,
  agencyCreators,
  agencyMembers,
  briefs,
  creatorNoGoCategories,
  creatorStats,
  creators,
  noGoCategories,
  packages,
  pastBrands,
  screeningRuns,
  users,
} from '../schema';

loadEnv({ path: '.env.local' });
loadEnv();

function sha256Hex(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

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

async function seed() {
  const { db, client } = createDb(requireDatabaseUrl());

  try {
    // --- Shared no-go categories (upsert by slug) ---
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

    // --- Fictional agency + owner ---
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

    // Fictional agency admin (invite-only sign-in for local agency mode).
    const [samAdmin] = await db
      .insert(users)
      .values({
        email: 'sam@sample-talent.example',
        name: 'Sam Admin',
        isPlatformAdmin: false,
      })
      .onConflictDoUpdate({
        target: users.email,
        set: { name: 'Sam Admin' },
      })
      .returning();

    await db
      .insert(agencyMembers)
      .values({
        agencyId: sampleAgency.id,
        userId: samAdmin.id,
        role: 'admin',
      })
      .onConflictDoNothing();

    // Optional: Alex also on Sample Talent team as member (dual role demo).
    await db
      .insert(agencyMembers)
      .values({
        agencyId: sampleAgency.id,
        userId: alexUser.id,
        role: 'member',
      })
      .onConflictDoNothing();

    // --- @alexsample (live fictional) ---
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

    // Packages for Alex (idempotent: insert only when none exist)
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

    // Past brands + public no-go (fictional; hide-empty sections exercise on public page)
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

    const alexPackages = await db
      .select()
      .from(packages)
      .where(eq(packages.creatorId, alex.id));
    const reelPackage = alexPackages.find((p) => p.title === '1 Reel + 3 Stories');

    // --- @jordandemo (demo_private, briefs off) ---
    await db
      .insert(creators)
      .values({
        handle: 'jordandemo',
        displayName: 'Jordan Demo',
        bio: 'Fictional demo creator for token-gated page tests.',
        visibility: 'demo_private',
        briefsEnabled: false,
        consentStatus: 'not_requested',
        demoLabel: 'Unofficial mockup',
        demoTokenHash: sha256Hex('dev-only-jordan-demo-token-not-for-prod'),
        photoUrl: '/brand/logo-mark.svg',
      })
      .onConflictDoUpdate({
        target: creators.handle,
        set: {
          displayName: 'Jordan Demo',
          bio: 'Fictional demo creator for token-gated page tests.',
          visibility: 'demo_private',
          briefsEnabled: false,
          consentStatus: 'not_requested',
          demoLabel: 'Unofficial mockup',
          // Stable local/dev token so Phase 3 tests can use a known value.
          demoTokenHash: sha256Hex('dev-only-jordan-demo-token-not-for-prod'),
        },
      });

    // --- Atarimae + Book Erin (demo_private, public facts only) ---
    const [atarimae] = await db
      .insert(agencies)
      .values({
        name: 'Atarimae',
        slug: 'atarimae',
        // Public agency name only; no invented contact or claim of endorsement.
      })
      .onConflictDoUpdate({
        target: agencies.slug,
        set: { name: 'Atarimae' },
      })
      .returning();

    const erinDemoToken = randomBytes(32).toString('base64url');
    const erinDemoTokenHash = sha256Hex(erinDemoToken);

    const [existingErin] = await db
      .select()
      .from(creators)
      .where(eq(creators.handle, 'erinvholland'))
      .limit(1);

    let erinId: string;
    if (existingErin) {
      erinId = existingErin.id;
      // Keep an existing demo_token_hash so re-seed does not invalidate a shared link.
      await db
        .update(creators)
        .set({
          displayName: 'Erin Holland',
          bio: 'Australian TV host and cricket presenter',
          locationLabel: 'Australia',
          visibility: 'demo_private',
          briefsEnabled: false,
          consentStatus: 'not_requested',
          demoLabel: 'Unofficial mockup',
          photoUrl: '/brand/logo-mark.svg',
          bookMeFor: [],
        })
        .where(eq(creators.id, erinId));
    } else {
      const [erin] = await db
        .insert(creators)
        .values({
          handle: 'erinvholland',
          displayName: 'Erin Holland',
          bio: 'Australian TV host and cricket presenter',
          locationLabel: 'Australia',
          visibility: 'demo_private',
          briefsEnabled: false,
          consentStatus: 'not_requested',
          demoLabel: 'Unofficial mockup',
          demoTokenHash: erinDemoTokenHash,
          photoUrl: '/brand/logo-mark.svg',
          bookMeFor: [],
        })
        .returning();
      erinId = erin.id;

      const appUrl = (process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000').replace(
        /\/$/,
        '',
      );
      // Printed once for local use. Never commit the raw token.
      console.log('');
      console.log('Book Erin demo URL (save locally; token is not stored in git):');
      console.log(`${appUrl}/demo/erinvholland?t=${erinDemoToken}`);
      console.log('');
    }

    // Stats: Not visible — do not invent follower counts (814K vs ~926K conflict).
    for (const platform of ['instagram', 'tiktok', 'youtube'] as const) {
      await db
        .insert(creatorStats)
        .values({
          creatorId: erinId,
          platform,
          followerCount: null,
          isVisible: false,
          sourceNote: 'unconfirmed — conflicting or missing public sources; show Not visible',
          statUpdatedAt: null,
        })
        .onConflictDoNothing();
    }

    // Example packages only (prefixed); no past brands; no no-go list.
    const erinPackages = await db
      .select({ id: packages.id })
      .from(packages)
      .where(eq(packages.creatorId, erinId));
    if (erinPackages.length === 0) {
      await db.insert(packages).values([
        {
          creatorId: erinId,
          title: 'Example package: 1 Reel + 3 Stories',
          description: 'Placeholder example only — not a real package.',
          displayMode: 'request_quote',
          sortOrder: 0,
        },
      ]);
    }

    await db
      .insert(agencyCreators)
      .values({
        agencyId: atarimae.id,
        creatorId: erinId,
        status: 'active',
        approvalMode: 'either',
        agencyCanEdit: true,
        showManagedByBadge: true,
      })
      .onConflictDoUpdate({
        target: [agencyCreators.agencyId, agencyCreators.creatorId],
        set: {
          status: 'active',
          showManagedByBadge: true,
          endedAt: null,
        },
      });

    // Optional: link Alex to Sample Talent as active (fictional roster).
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

    // --- Fictional briefs (example domains only) ---
    const existingBriefs = await db.select({ id: briefs.id }).from(briefs).limit(1);
    if (existingBriefs.length === 0 && reelPackage) {
      const briefRows = await db
        .insert(briefs)
        .values([
          {
            creatorId: alex.id,
            packageId: reelPackage.id,
            brandName: 'Example Tea Co',
            brandWebsiteUrl: 'https://tea.example',
            contactName: 'Sam Brand',
            contactEmail: 'sam@tea.example',
            contactEmailDomain: 'tea.example',
            budgetRange: '1000-2500',
            budgetRangeMinMinor: 100_000,
            budgetRangeMaxMinor: 250_000,
            budgetCurrency: 'AUD',
            message: 'Fictional brief for a tea launch (seed).',
            consentShareContact: true,
            status: 'new',
            screeningState: 'screened',
            latestScore: 78,
            latestSummary: 'Legitimate product brand; budget in range.',
            statusTokenHash: sha256Hex('seed-status-token-strong'),
            submitterIpHash: sha256Hex('seed-ip-1'),
          },
          {
            creatorId: alex.id,
            packageId: reelPackage.id,
            brandName: 'Example Crypto Drop',
            brandWebsiteUrl: 'https://crypto-drop.example',
            contactName: 'Casey Coin',
            contactEmail: 'casey@crypto-drop.example',
            contactEmailDomain: 'crypto-drop.example',
            budgetRange: 'prefer_not_to_say',
            message: 'Fictional brief that should look weak / no-go (seed).',
            consentShareContact: true,
            status: 'new',
            screeningState: 'screened',
            latestScore: 22,
            latestSummary: 'Possible crypto / no-go conflict; needs human review.',
            statusTokenHash: sha256Hex('seed-status-token-weak'),
            submitterIpHash: sha256Hex('seed-ip-2'),
          },
          {
            creatorId: alex.id,
            brandName: 'Ambiguous Startup',
            brandWebsiteUrl: 'https://ambiguous.example',
            contactName: 'Riley Review',
            contactEmail: 'riley@ambiguous.example',
            contactEmailDomain: 'ambiguous.example',
            budgetRange: '500-1000',
            budgetCurrency: 'USD',
            message: 'Fictional brief left as needs_review (seed).',
            consentShareContact: true,
            status: 'new',
            screeningState: 'needs_review',
            latestScore: null,
            latestSummary: null,
            statusTokenHash: sha256Hex('seed-status-token-review'),
            submitterIpHash: sha256Hex('seed-ip-3'),
          },
        ])
        .returning();

      const strong = briefRows[0];
      const weak = briefRows[1];
      if (strong) {
        await db.insert(screeningRuns).values({
          briefId: strong.id,
          runNumber: 1,
          promptVersion: process.env.SCREENING_PROMPT_VERSION ?? 'dd-screen-2026-12-04-v1',
          provider: 'none',
          deterministicChecks: { brand_website: 'pass', no_go_match: 'pass', budget_fit: 'pass' },
          score: 78,
          recommendation: 'strong',
          summary: 'Legitimate product brand; budget in range.',
          schemaValid: true,
        });
      }
      if (weak) {
        await db.insert(screeningRuns).values({
          briefId: weak.id,
          runNumber: 1,
          promptVersion: process.env.SCREENING_PROMPT_VERSION ?? 'dd-screen-2026-12-04-v1',
          provider: 'none',
          deterministicChecks: { brand_website: 'warn', no_go_match: 'fail', budget_fit: 'unknown' },
          score: 22,
          recommendation: 'weak',
          summary: 'Possible crypto / no-go conflict; needs human review.',
          schemaValid: true,
        });
      }
    }

    console.log('Seed complete: no-go categories, fictional creators, Book Erin demo_private.');
  } finally {
    await client.end({ timeout: 5 });
  }
}

seed().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
