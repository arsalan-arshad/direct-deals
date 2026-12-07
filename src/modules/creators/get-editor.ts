/**
 * Load page editor payload for a creator (docs/API_ROUTES.md §5 GET).
 * Domain module: no Next.js imports.
 */
import { and, asc, eq } from 'drizzle-orm';

import { isMissingSchemaObjectError } from '@/src/db/pg-errors';
import {
  agencyCreators,
  creatorNoGoCategories,
  creatorStats,
  creators,
  noGoCategories,
  packages,
  pastBrands,
} from '@/src/db/schema';
import type { ResolvedRoles } from '@/src/modules/auth/roles';

import { canEditCreatorPage } from './edit-permissions';
import type { CreatorsDb } from './load-page-source';
import type { PlatformId } from './public-page';
import { sortPlatforms } from './public-page';
import {
  findStaleStats,
  hasStaleStats,
  type StaleStat,
} from './stale-stats';

export type EditorStatRow = {
  id: string;
  platform: PlatformId;
  profileUrl: string | null;
  followerCount: number | null;
  isVisible: boolean;
  sourceNote: string | null;
  statUpdatedAt: Date | null;
};

export type EditorPackageRow = {
  id: string;
  title: string;
  description: string | null;
  displayMode: 'starting_from' | 'request_quote';
  startingFromLabel: string | null;
  budgetFloorMinor: number | null;
  budgetFloorCurrency: string | null;
  isActive: boolean;
  sortOrder: number;
};

export type EditorPastBrandRow = {
  id: string;
  name: string;
  logoUrl: string | null;
  linkUrl: string | null;
  sortOrder: number;
};

export type EditorNoGoRow = {
  id: string;
  categoryId: string | null;
  categorySlug: string | null;
  categoryLabel: string | null;
  customLabel: string | null;
  isPublic: boolean;
};

export type EditorCatalogCategory = {
  id: string;
  slug: string;
  label: string;
};

export type CreatorEditorData = {
  id: string;
  handle: string;
  displayName: string;
  photoUrl: string | null;
  bio: string | null;
  niche: string | null;
  bookMeFor: string[];
  locationLabel: string | null;
  visibility: string;
  briefsEnabled: boolean;
  consentStatus: string;
  ownershipVerificationCode: string | null;
  ownershipVerificationMethod: string | null;
  ownershipProofUrl: string | null;
  ownershipVerifiedAt: Date | null;
  agencyCanEdit: boolean | null;
  approvalMode: string | null;
  stats: EditorStatRow[];
  pastBrands: EditorPastBrandRow[];
  packages: EditorPackageRow[];
  noGo: EditorNoGoRow[];
  catalogCategories: EditorCatalogCategory[];
  staleStats: StaleStat[];
  hasStaleStats: boolean;
  /** Preview path for public/demo pages. */
  previewPath: string;
};

export type GetEditorResult =
  | { ok: true; data: CreatorEditorData }
  | { ok: false; code: 'not_found' | 'forbidden' | 'unavailable' };

/**
 * Resolve active agency_can_edit for this user on the creator (null if not applicable).
 */
export async function loadAgencyCanEditForUser(
  db: CreatorsDb,
  roles: ResolvedRoles,
  creatorId: string,
): Promise<boolean | null> {
  if (roles.agencyMemberships.length === 0) return null;
  if (!roles.agencyCreatorIds.includes(creatorId)) return null;

  const agencyIds = roles.agencyMemberships.map((m) => m.agencyId);
  const rows = await db
    .select({
      agencyCanEdit: agencyCreators.agencyCanEdit,
      approvalMode: agencyCreators.approvalMode,
      agencyId: agencyCreators.agencyId,
    })
    .from(agencyCreators)
    .where(
      and(
        eq(agencyCreators.creatorId, creatorId),
        eq(agencyCreators.status, 'active'),
      ),
    );

  const match = rows.find((r) => agencyIds.includes(r.agencyId));
  return match ? match.agencyCanEdit : null;
}

export async function getCreatorEditor(input: {
  db: CreatorsDb;
  roles: ResolvedRoles;
  creatorId: string;
  staleAfterDays: number;
}): Promise<GetEditorResult> {
  try {
    return await loadCreatorEditor(input);
  } catch (error) {
    if (isMissingSchemaObjectError(error)) {
      return { ok: false, code: 'unavailable' };
    }
    throw error;
  }
}

async function loadCreatorEditor(input: {
  db: CreatorsDb;
  roles: ResolvedRoles;
  creatorId: string;
  staleAfterDays: number;
}): Promise<GetEditorResult> {
  const { db, roles, creatorId, staleAfterDays } = input;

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
      visibility: creators.visibility,
      briefsEnabled: creators.briefsEnabled,
      consentStatus: creators.consentStatus,
      ownershipVerificationCode: creators.ownershipVerificationCode,
      ownershipVerificationMethod: creators.ownershipVerificationMethod,
      ownershipProofUrl: creators.ownershipProofUrl,
      ownershipVerifiedAt: creators.ownershipVerifiedAt,
    })
    .from(creators)
    .where(eq(creators.id, creatorId))
    .limit(1);

  const creator = creatorRows[0];
  if (!creator) return { ok: false, code: 'not_found' };

  const agencyRows = await db
    .select({
      agencyCanEdit: agencyCreators.agencyCanEdit,
      approvalMode: agencyCreators.approvalMode,
      agencyId: agencyCreators.agencyId,
    })
    .from(agencyCreators)
    .where(
      and(
        eq(agencyCreators.creatorId, creatorId),
        eq(agencyCreators.status, 'active'),
      ),
    )
    .limit(1);

  const activeAgency = agencyRows[0] ?? null;
  const agencyCanEditForUser =
    activeAgency && roles.agencyCreatorIds.includes(creatorId)
      ? activeAgency.agencyCanEdit
      : null;

  const edit = canEditCreatorPage({
    roles,
    creatorId,
    agencyCanEdit: agencyCanEditForUser,
  });
  if (!edit.allowed) return { ok: false, code: 'forbidden' };

  const [statsRows, brandRows, packageRows, noGoRows, catalogRows] =
    await Promise.all([
      db
        .select({
          id: creatorStats.id,
          platform: creatorStats.platform,
          profileUrl: creatorStats.profileUrl,
          followerCount: creatorStats.followerCount,
          isVisible: creatorStats.isVisible,
          sourceNote: creatorStats.sourceNote,
          statUpdatedAt: creatorStats.statUpdatedAt,
        })
        .from(creatorStats)
        .where(eq(creatorStats.creatorId, creatorId)),
      db
        .select({
          id: pastBrands.id,
          name: pastBrands.name,
          logoUrl: pastBrands.logoUrl,
          linkUrl: pastBrands.linkUrl,
          sortOrder: pastBrands.sortOrder,
        })
        .from(pastBrands)
        .where(eq(pastBrands.creatorId, creatorId))
        .orderBy(asc(pastBrands.sortOrder)),
      db
        .select({
          id: packages.id,
          title: packages.title,
          description: packages.description,
          displayMode: packages.displayMode,
          startingFromLabel: packages.startingFromLabel,
          budgetFloorMinor: packages.budgetFloorMinor,
          budgetFloorCurrency: packages.budgetFloorCurrency,
          isActive: packages.isActive,
          sortOrder: packages.sortOrder,
        })
        .from(packages)
        .where(eq(packages.creatorId, creatorId))
        .orderBy(asc(packages.sortOrder)),
      db
        .select({
          id: creatorNoGoCategories.id,
          categoryId: creatorNoGoCategories.categoryId,
          customLabel: creatorNoGoCategories.customLabel,
          isPublic: creatorNoGoCategories.isPublic,
          categorySlug: noGoCategories.slug,
          categoryLabel: noGoCategories.label,
        })
        .from(creatorNoGoCategories)
        .leftJoin(
          noGoCategories,
          eq(creatorNoGoCategories.categoryId, noGoCategories.id),
        )
        .where(eq(creatorNoGoCategories.creatorId, creatorId)),
      db
        .select({
          id: noGoCategories.id,
          slug: noGoCategories.slug,
          label: noGoCategories.label,
        })
        .from(noGoCategories)
        .orderBy(asc(noGoCategories.label)),
    ]);

  const stats = sortPlatforms(
    statsRows.map((s) => ({
      ...s,
      platform: s.platform as PlatformId,
    })),
  );

  const staleStats = findStaleStats(stats, staleAfterDays);
  const previewPath =
    creator.visibility === 'demo_private'
      ? `/demo/${creator.handle}`
      : `/@${creator.handle}`;

  return {
    ok: true,
    data: {
      id: creator.id,
      handle: creator.handle,
      displayName: creator.displayName,
      photoUrl: creator.photoUrl,
      bio: creator.bio,
      niche: creator.niche,
      bookMeFor: creator.bookMeFor ?? [],
      locationLabel: creator.locationLabel,
      visibility: creator.visibility,
      briefsEnabled: creator.briefsEnabled,
      consentStatus: creator.consentStatus,
      ownershipVerificationCode: creator.ownershipVerificationCode,
      ownershipVerificationMethod: creator.ownershipVerificationMethod,
      ownershipProofUrl: creator.ownershipProofUrl,
      ownershipVerifiedAt: creator.ownershipVerifiedAt,
      agencyCanEdit: activeAgency?.agencyCanEdit ?? null,
      approvalMode: activeAgency?.approvalMode ?? null,
      stats,
      pastBrands: brandRows,
      packages: packageRows.map((p) => ({
        ...p,
        displayMode: p.displayMode as 'starting_from' | 'request_quote',
      })),
      noGo: noGoRows.map((n) => ({
        id: n.id,
        categoryId: n.categoryId,
        categorySlug: n.categorySlug,
        categoryLabel: n.categoryLabel,
        customLabel: n.customLabel,
        isPublic: n.isPublic,
      })),
      catalogCategories: catalogRows,
      staleStats,
      hasStaleStats: hasStaleStats(stats, staleAfterDays),
      previewPath,
    },
  };
}
