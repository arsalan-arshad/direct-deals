/**
 * Self-serve agency creation during onboarding.
 * Domain module: no Next.js imports.
 */
import { and, eq } from 'drizzle-orm';

import {
  agencies,
  agencyCreators,
  agencyMembers,
  auditEvents,
  creators,
} from '@/src/db/schema';
import type { ResolvedRoles } from '@/src/modules/auth/roles';
import { normaliseHandle } from '@/src/modules/creators/handles';

import type { OnboardingDb } from './create-creator';
import type { CreateAgencyOnboardingInput } from './schema';

export type CreateAgencyOnboardingResult =
  | {
      ok: true;
      agencyId: string;
      slug: string;
      invitedHandles: string[];
      skippedHandles: string[];
    }
  | {
      ok: false;
      code: 'already_member' | 'slug_taken' | 'forbidden' | 'validation_error';
      message: string;
    };

function slugifyAgencyName(name: string): string {
  const base = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return base.length >= 2 ? base : `agency-${Date.now().toString(36)}`;
}

async function uniqueAgencySlug(db: OnboardingDb, preferred: string): Promise<string> {
  let candidate = preferred;
  for (let i = 0; i < 20; i += 1) {
    const existing = await db
      .select({ id: agencies.id })
      .from(agencies)
      .where(eq(agencies.slug, candidate))
      .limit(1);
    if (!existing[0]) return candidate;
    candidate = `${preferred.slice(0, 40)}-${(i + 2).toString(36)}`;
  }
  return `${preferred.slice(0, 32)}-${Date.now().toString(36)}`;
}

export async function createAgencyFromOnboarding(input: {
  db: OnboardingDb;
  roles: ResolvedRoles;
  data: CreateAgencyOnboardingInput;
}): Promise<CreateAgencyOnboardingResult> {
  const { db, roles, data } = input;

  if (roles.agencyMemberships.length > 0) {
    return {
      ok: false,
      code: 'already_member',
      message: 'You already belong to an agency.',
    };
  }

  const preferredSlug = slugifyAgencyName(data.name);
  const slug = await uniqueAgencySlug(db, preferredSlug);

  const [created] = await db
    .insert(agencies)
    .values({
      name: data.name,
      slug,
      websiteUrl: data.websiteUrl ?? null,
    })
    .returning({ id: agencies.id });

  if (!created) {
    return {
      ok: false,
      code: 'forbidden',
      message: 'Could not create agency.',
    };
  }

  await db.insert(agencyMembers).values({
    agencyId: created.id,
    userId: roles.productUserId,
    role: 'admin',
  });

  await db.insert(auditEvents).values({
    entityType: 'agency',
    entityId: created.id,
    action: 'onboarding_created',
    actorType: 'user',
    actorUserId: roles.productUserId,
    metadata: { slug },
  });

  const invitedHandles: string[] = [];
  const skippedHandles: string[] = [];

  for (const rawHandle of data.inviteCreatorHandles ?? []) {
    const handle = normaliseHandle(rawHandle);
    const creator = await db
      .select({ id: creators.id, handle: creators.handle })
      .from(creators)
      .where(eq(creators.handle, handle))
      .limit(1);
    if (!creator[0]) {
      skippedHandles.push(handle);
      continue;
    }

    const existingActive = await db
      .select({ agencyId: agencyCreators.agencyId })
      .from(agencyCreators)
      .where(
        and(
          eq(agencyCreators.creatorId, creator[0].id),
          eq(agencyCreators.status, 'active'),
        ),
      )
      .limit(1);
    if (existingActive[0]) {
      skippedHandles.push(handle);
      continue;
    }

    const existingSame = await db
      .select({ status: agencyCreators.status })
      .from(agencyCreators)
      .where(
        and(
          eq(agencyCreators.agencyId, created.id),
          eq(agencyCreators.creatorId, creator[0].id),
        ),
      )
      .limit(1);

    if (existingSame[0] && existingSame[0].status !== 'ended') {
      skippedHandles.push(handle);
      continue;
    }

    if (existingSame[0]?.status === 'ended') {
      await db
        .update(agencyCreators)
        .set({
          status: 'invited',
          endedAt: null,
          approvalMode: 'either',
          agencyCanEdit: true,
          showManagedByBadge: true,
        })
        .where(
          and(
            eq(agencyCreators.agencyId, created.id),
            eq(agencyCreators.creatorId, creator[0].id),
          ),
        );
    } else {
      await db.insert(agencyCreators).values({
        agencyId: created.id,
        creatorId: creator[0].id,
        status: 'invited',
        approvalMode: 'either',
        agencyCanEdit: true,
        showManagedByBadge: true,
      });
    }

    invitedHandles.push(handle);
  }

  return {
    ok: true,
    agencyId: created.id,
    slug,
    invitedHandles,
    skippedHandles,
  };
}
