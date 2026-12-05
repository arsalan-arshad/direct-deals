/**
 * Self-serve creator page creation (pending_review until admin approves).
 * Domain module: no Next.js imports.
 */
import { eq } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';

import type * as schema from '@/src/db/schema';
import {
  auditEvents,
  creatorNoGoCategories,
  creatorStats,
  creators,
  packages,
} from '@/src/db/schema';
import { validateHandle } from '@/src/modules/creators/handles';

import type { CreateCreatorOnboardingInput } from './schema';
import { generateOwnershipVerificationCode } from './verification-code';

export type OnboardingDb = PostgresJsDatabase<typeof schema>;

export type CreateCreatorOnboardingResult =
  | {
      ok: true;
      creatorId: string;
      handle: string;
      ownershipVerificationCode: string;
    }
  | {
      ok: false;
      code: 'handle_taken' | 'handle_invalid' | 'already_has_page' | 'forbidden';
      message: string;
    };

export async function createCreatorFromOnboarding(input: {
  db: OnboardingDb;
  productUserId: string;
  displayNameFallback?: string | null;
  data: CreateCreatorOnboardingInput;
}): Promise<CreateCreatorOnboardingResult> {
  const { db, productUserId, data } = input;

  const existingOwned = await db
    .select({ id: creators.id })
    .from(creators)
    .where(eq(creators.ownerUserId, productUserId))
    .limit(1);
  if (existingOwned[0]) {
    return {
      ok: false,
      code: 'already_has_page',
      message: 'You already have a creator page.',
    };
  }

  const handleResult = validateHandle(data.handle);
  if (!handleResult.ok) {
    return {
      ok: false,
      code: 'handle_invalid',
      message: `Handle is ${handleResult.error.replace(/_/g, ' ')}.`,
    };
  }
  const handle = handleResult.handle;

  const taken = await db
    .select({ id: creators.id })
    .from(creators)
    .where(eq(creators.handle, handle))
    .limit(1);
  if (taken[0]) {
    return {
      ok: false,
      code: 'handle_taken',
      message: 'That handle is already taken.',
    };
  }

  const ownershipVerificationCode = generateOwnershipVerificationCode();
  const now = new Date();

  const [created] = await db
    .insert(creators)
    .values({
      handle,
      displayName: data.displayName,
      ownerUserId: productUserId,
      bio: data.bio ?? null,
      niche: data.niche ?? null,
      bookMeFor: data.bookMeFor ?? [],
      locationLabel: data.locationLabel ?? null,
      visibility: 'pending_review',
      briefsEnabled: true,
      consentStatus: 'granted',
      consentRecordedAt: now,
      consentNote: 'Self sign-up; owner consented by creating the page.',
      ownershipVerificationCode,
      ownershipVerificationMethod: data.ownershipVerificationMethod,
      ownershipProofUrl: data.ownershipProofUrl ?? null,
    })
    .returning({ id: creators.id });

  if (!created) {
    return {
      ok: false,
      code: 'forbidden',
      message: 'Could not create creator page.',
    };
  }

  for (const stat of data.stats ?? []) {
    const count = stat.followerCount;
    const hasCount = count !== null && count !== undefined;
    await db.insert(creatorStats).values({
      creatorId: created.id,
      platform: stat.platform,
      profileUrl: stat.profileUrl ?? null,
      followerCount: hasCount ? count : null,
      isVisible: hasCount,
      sourceNote: hasCount ? 'Owner entered during onboarding' : 'Not visible',
      statUpdatedAt: hasCount ? now : null,
    });
  }

  for (const [sortOrder, pkg] of (data.packages ?? []).entries()) {
    await db.insert(packages).values({
      creatorId: created.id,
      title: pkg.title,
      description: pkg.description ?? null,
      displayMode: pkg.displayMode ?? 'request_quote',
      startingFromLabel:
        pkg.displayMode === 'starting_from' ? (pkg.startingFromLabel ?? null) : null,
      isActive: true,
      sortOrder,
    });
  }

  for (const rule of data.noGoRules ?? []) {
    await db.insert(creatorNoGoCategories).values({
      creatorId: created.id,
      categoryId: null,
      customLabel: rule.customLabel,
      isPublic: rule.isPublic ?? true,
    });
  }

  await db.insert(auditEvents).values({
    entityType: 'creator',
    entityId: created.id,
    action: 'onboarding_created',
    actorType: 'user',
    actorUserId: productUserId,
    metadata: {
      visibility: 'pending_review',
      handle,
    },
  });

  return {
    ok: true,
    creatorId: created.id,
    handle,
    ownershipVerificationCode,
  };
}
