/**
 * Page editor mutations (docs/API_ROUTES.md §5).
 * Domain module: no Next.js imports.
 */
import { and, eq, inArray } from 'drizzle-orm';

import {
  agencyCreators,
  auditEvents,
  creatorNoGoCategories,
  creatorStats,
  creators,
  noGoCategories,
  packages,
  pastBrands,
} from '@/src/db/schema';
import type { ResolvedRoles } from '@/src/modules/auth/roles';

import {
  canChangeCreatorVisibility,
  canEditCreatorPage,
} from './edit-permissions';
import type {
  CreatorProfilePatch,
  CreatorStatsPut,
  CreatorVisibilityPatch,
  NoGoPut,
  PackageCreateInput,
  PackagePatchInput,
  PastBrandsPut,
} from './editor-schema';
import type { CreatorsDb } from './load-page-source';

export type MutationResult =
  | { ok: true }
  | { ok: false; code: 'not_found' | 'forbidden' | 'validation_error'; message?: string };

async function assertCanEdit(
  db: CreatorsDb,
  roles: ResolvedRoles,
  creatorId: string,
): Promise<MutationResult | { ok: true; agencyCanEdit: boolean | null }> {
  const exists = await db
    .select({ id: creators.id })
    .from(creators)
    .where(eq(creators.id, creatorId))
    .limit(1);
  if (!exists[0]) return { ok: false, code: 'not_found' };

  let agencyCanEdit: boolean | null = null;
  if (roles.agencyCreatorIds.includes(creatorId)) {
    const agencyIds = roles.agencyMemberships.map((m) => m.agencyId);
    const link = await db
      .select({
        agencyCanEdit: agencyCreators.agencyCanEdit,
        agencyId: agencyCreators.agencyId,
      })
      .from(agencyCreators)
      .where(
        and(
          eq(agencyCreators.creatorId, creatorId),
          eq(agencyCreators.status, 'active'),
        ),
      );
    const match = link.find((r) => agencyIds.includes(r.agencyId));
    agencyCanEdit = match ? match.agencyCanEdit : null;
  }

  const edit = canEditCreatorPage({ roles, creatorId, agencyCanEdit });
  if (!edit.allowed) return { ok: false, code: 'forbidden' };
  return { ok: true, agencyCanEdit };
}

async function writeAudit(
  db: CreatorsDb,
  input: {
    creatorId: string;
    action: string;
    actorUserId: string;
    metadata?: Record<string, unknown>;
  },
): Promise<void> {
  await db.insert(auditEvents).values({
    entityType: 'creator',
    entityId: input.creatorId,
    action: input.action,
    actorType: 'user',
    actorUserId: input.actorUserId,
    metadata: input.metadata ?? null,
  });
}

export async function updateCreatorProfile(input: {
  db: CreatorsDb;
  roles: ResolvedRoles;
  creatorId: string;
  patch: CreatorProfilePatch;
}): Promise<MutationResult> {
  const gate = await assertCanEdit(input.db, input.roles, input.creatorId);
  if (!gate.ok) return gate;

  const set: Record<string, unknown> = { updatedAt: new Date() };
  if (input.patch.displayName !== undefined) set.displayName = input.patch.displayName;
  if (input.patch.bio !== undefined) set.bio = input.patch.bio;
  if (input.patch.photoUrl !== undefined) set.photoUrl = input.patch.photoUrl;
  if (input.patch.bookMeFor !== undefined) set.bookMeFor = input.patch.bookMeFor;
  if (input.patch.locationLabel !== undefined) {
    set.locationLabel = input.patch.locationLabel;
  }

  await input.db
    .update(creators)
    .set(set)
    .where(eq(creators.id, input.creatorId));

  await writeAudit(input.db, {
    creatorId: input.creatorId,
    action: 'profile_updated',
    actorUserId: input.roles.productUserId,
  });

  return { ok: true };
}

/**
 * Replace platform stats for a creator. Sets `stat_updated_at = now()` for each row.
 */
export async function replaceCreatorStats(input: {
  db: CreatorsDb;
  roles: ResolvedRoles;
  creatorId: string;
  body: CreatorStatsPut;
}): Promise<MutationResult> {
  const gate = await assertCanEdit(input.db, input.roles, input.creatorId);
  if (!gate.ok) return gate;

  const platforms = input.body.stats.map((s) => s.platform);
  if (new Set(platforms).size !== platforms.length) {
    return {
      ok: false,
      code: 'validation_error',
      message: 'Duplicate platforms are not allowed.',
    };
  }

  const now = new Date();

  await input.db
    .delete(creatorStats)
    .where(eq(creatorStats.creatorId, input.creatorId));

  if (input.body.stats.length > 0) {
    await input.db.insert(creatorStats).values(
      input.body.stats.map((s) => ({
        creatorId: input.creatorId,
        platform: s.platform,
        profileUrl: s.profileUrl ?? null,
        followerCount: s.isVisible ? (s.followerCount ?? null) : null,
        isVisible: s.isVisible,
        sourceNote: s.sourceNote ?? null,
        statUpdatedAt: now,
        updatedAt: now,
      })),
    );
  }

  await writeAudit(input.db, {
    creatorId: input.creatorId,
    action: 'stats_updated',
    actorUserId: input.roles.productUserId,
    metadata: { platforms },
  });

  return { ok: true };
}

export async function replacePastBrands(input: {
  db: CreatorsDb;
  roles: ResolvedRoles;
  creatorId: string;
  body: PastBrandsPut;
}): Promise<MutationResult> {
  const gate = await assertCanEdit(input.db, input.roles, input.creatorId);
  if (!gate.ok) return gate;

  await input.db
    .delete(pastBrands)
    .where(eq(pastBrands.creatorId, input.creatorId));

  if (input.body.pastBrands.length > 0) {
    await input.db.insert(pastBrands).values(
      input.body.pastBrands.map((b, i) => ({
        creatorId: input.creatorId,
        name: b.name,
        logoUrl: b.logoUrl ?? null,
        linkUrl: b.linkUrl ?? null,
        sortOrder: b.sortOrder ?? i,
      })),
    );
  }

  await writeAudit(input.db, {
    creatorId: input.creatorId,
    action: 'past_brands_updated',
    actorUserId: input.roles.productUserId,
    metadata: { count: input.body.pastBrands.length },
  });

  return { ok: true };
}

export async function createPackage(input: {
  db: CreatorsDb;
  roles: ResolvedRoles;
  creatorId: string;
  body: PackageCreateInput;
}): Promise<MutationResult | { ok: true; id: string }> {
  const gate = await assertCanEdit(input.db, input.roles, input.creatorId);
  if (!gate.ok) return gate;

  const [row] = await input.db
    .insert(packages)
    .values({
      creatorId: input.creatorId,
      title: input.body.title,
      description: input.body.description ?? null,
      displayMode: input.body.displayMode,
      startingFromLabel:
        input.body.displayMode === 'starting_from'
          ? (input.body.startingFromLabel ?? null)
          : null,
      budgetFloorMinor: input.body.budgetFloorMinor ?? null,
      budgetFloorCurrency: input.body.budgetFloorCurrency ?? null,
      isActive: input.body.isActive ?? true,
      sortOrder: input.body.sortOrder ?? 0,
    })
    .returning({ id: packages.id });

  await writeAudit(input.db, {
    creatorId: input.creatorId,
    action: 'package_created',
    actorUserId: input.roles.productUserId,
    metadata: { packageId: row.id },
  });

  return { ok: true, id: row.id };
}

export async function patchPackage(input: {
  db: CreatorsDb;
  roles: ResolvedRoles;
  creatorId: string;
  packageId: string;
  body: PackagePatchInput;
}): Promise<MutationResult> {
  const gate = await assertCanEdit(input.db, input.roles, input.creatorId);
  if (!gate.ok) return gate;

  const existing = await input.db
    .select({ id: packages.id, displayMode: packages.displayMode })
    .from(packages)
    .where(
      and(
        eq(packages.id, input.packageId),
        eq(packages.creatorId, input.creatorId),
      ),
    )
    .limit(1);

  if (!existing[0]) return { ok: false, code: 'not_found' };

  const displayMode = input.body.displayMode ?? existing[0].displayMode;
  const set: Record<string, unknown> = { updatedAt: new Date() };
  if (input.body.title !== undefined) set.title = input.body.title;
  if (input.body.description !== undefined) set.description = input.body.description;
  if (input.body.displayMode !== undefined) set.displayMode = input.body.displayMode;
  if (input.body.startingFromLabel !== undefined) {
    set.startingFromLabel =
      displayMode === 'starting_from' ? input.body.startingFromLabel : null;
  } else if (input.body.displayMode === 'request_quote') {
    set.startingFromLabel = null;
  }
  if (input.body.budgetFloorMinor !== undefined) {
    set.budgetFloorMinor = input.body.budgetFloorMinor;
  }
  if (input.body.budgetFloorCurrency !== undefined) {
    set.budgetFloorCurrency = input.body.budgetFloorCurrency;
  }
  if (input.body.isActive !== undefined) set.isActive = input.body.isActive;
  if (input.body.sortOrder !== undefined) set.sortOrder = input.body.sortOrder;

  await input.db
    .update(packages)
    .set(set)
    .where(eq(packages.id, input.packageId));

  await writeAudit(input.db, {
    creatorId: input.creatorId,
    action: 'package_updated',
    actorUserId: input.roles.productUserId,
    metadata: { packageId: input.packageId },
  });

  return { ok: true };
}

export async function deletePackage(input: {
  db: CreatorsDb;
  roles: ResolvedRoles;
  creatorId: string;
  packageId: string;
}): Promise<MutationResult> {
  const gate = await assertCanEdit(input.db, input.roles, input.creatorId);
  if (!gate.ok) return gate;

  const deleted = await input.db
    .delete(packages)
    .where(
      and(
        eq(packages.id, input.packageId),
        eq(packages.creatorId, input.creatorId),
      ),
    )
    .returning({ id: packages.id });

  if (!deleted[0]) return { ok: false, code: 'not_found' };

  await writeAudit(input.db, {
    creatorId: input.creatorId,
    action: 'package_deleted',
    actorUserId: input.roles.productUserId,
    metadata: { packageId: input.packageId },
  });

  return { ok: true };
}

export async function replaceNoGo(input: {
  db: CreatorsDb;
  roles: ResolvedRoles;
  creatorId: string;
  body: NoGoPut;
}): Promise<MutationResult> {
  const gate = await assertCanEdit(input.db, input.roles, input.creatorId);
  if (!gate.ok) return gate;

  const categoryIds = input.body.entries
    .map((e) => e.categoryId)
    .filter((id): id is string => Boolean(id));

  if (categoryIds.length > 0) {
    const existing = await input.db
      .select({ id: noGoCategories.id })
      .from(noGoCategories)
      .where(inArray(noGoCategories.id, categoryIds));
    if (existing.length !== new Set(categoryIds).size) {
      return {
        ok: false,
        code: 'validation_error',
        message: 'Unknown no-go category.',
      };
    }
  }

  await input.db
    .delete(creatorNoGoCategories)
    .where(eq(creatorNoGoCategories.creatorId, input.creatorId));

  if (input.body.entries.length > 0) {
    await input.db.insert(creatorNoGoCategories).values(
      input.body.entries.map((e) => ({
        creatorId: input.creatorId,
        categoryId: e.categoryId ?? null,
        customLabel: e.customLabel ?? null,
        isPublic: e.isPublic ?? true,
      })),
    );
  }

  await writeAudit(input.db, {
    creatorId: input.creatorId,
    action: 'no_go_updated',
    actorUserId: input.roles.productUserId,
    metadata: { count: input.body.entries.length },
  });

  return { ok: true };
}

/**
 * Platform-admin visibility / briefs_enabled change.
 * Enforces demo ⇒ briefs disabled and consent for going live from demo.
 */
export async function updateCreatorVisibility(input: {
  db: CreatorsDb;
  roles: ResolvedRoles;
  creatorId: string;
  patch: CreatorVisibilityPatch;
}): Promise<MutationResult> {
  if (!canChangeCreatorVisibility(input.roles)) {
    return { ok: false, code: 'forbidden' };
  }

  const rows = await input.db
    .select({
      id: creators.id,
      visibility: creators.visibility,
      briefsEnabled: creators.briefsEnabled,
      consentStatus: creators.consentStatus,
    })
    .from(creators)
    .where(eq(creators.id, input.creatorId))
    .limit(1);

  const current = rows[0];
  if (!current) return { ok: false, code: 'not_found' };

  const nextVisibility = input.patch.visibility ?? current.visibility;
  let nextBriefs =
    input.patch.briefsEnabled !== undefined
      ? input.patch.briefsEnabled
      : current.briefsEnabled;

  if (nextVisibility === 'demo_private') {
    nextBriefs = false;
  }

  if (
    current.visibility === 'demo_private' &&
    (nextVisibility === 'live' || nextVisibility === 'unlisted') &&
    current.consentStatus !== 'granted'
  ) {
    return {
      ok: false,
      code: 'validation_error',
      message: 'Consent must be granted before a demo page can go live.',
    };
  }

  await input.db
    .update(creators)
    .set({
      visibility: nextVisibility,
      briefsEnabled: nextBriefs,
      updatedAt: new Date(),
    })
    .where(eq(creators.id, input.creatorId));

  await writeAudit(input.db, {
    creatorId: input.creatorId,
    action: 'visibility_updated',
    actorUserId: input.roles.productUserId,
    metadata: {
      visibility: nextVisibility,
      briefsEnabled: nextBriefs,
    },
  });

  return { ok: true };
}
