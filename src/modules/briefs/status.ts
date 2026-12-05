/**
 * Brand-facing brief status (API_ROUTES GET /api/briefs/status, SCREENS S7).
 * Never expose Gatekeeper scores, checks, or internal notes.
 * Domain module: no Next.js imports.
 */
import { eq } from 'drizzle-orm';

import { briefs, creators } from '@/src/db/schema';
import type { CreatorsDb } from '@/src/modules/creators/load-page-source';

import { hashStatusToken } from './tokens';

export type BrandBriefStatus = 'under_review' | 'accepted' | 'declined';

export type BrandStatusView = {
  creatorDisplayName: string;
  submittedAt: string; // ISO
  status: BrandBriefStatus;
  /** True when accepted — UI may say contacts were shared by email. */
  contactsShared: boolean;
};

export type GetBrandStatusResult =
  | { ok: true; view: BrandStatusView }
  | { ok: false; code: 'invalid_token' };

/** Map internal brief status to brand-safe wording. */
export function toBrandStatus(status: string): BrandBriefStatus {
  if (status === 'accepted') return 'accepted';
  if (status === 'declined') return 'declined';
  return 'under_review';
}

export function brandStatusLabel(status: BrandBriefStatus): string {
  switch (status) {
    case 'accepted':
      return 'Accepted';
    case 'declined':
      return 'Declined';
    default:
      return 'Under review';
  }
}

/**
 * Look up brief by raw status token (hashed for compare).
 */
export async function getBrandStatusByToken(
  db: CreatorsDb,
  rawToken: string,
): Promise<GetBrandStatusResult> {
  if (!rawToken.trim()) return { ok: false, code: 'invalid_token' };
  const tokenHash = hashStatusToken(rawToken.trim());

  const rows = await db
    .select({
      status: briefs.status,
      createdAt: briefs.createdAt,
      displayName: creators.displayName,
    })
    .from(briefs)
    .innerJoin(creators, eq(briefs.creatorId, creators.id))
    .where(eq(briefs.statusTokenHash, tokenHash))
    .limit(1);

  const row = rows[0];
  if (!row) return { ok: false, code: 'invalid_token' };

  const brandStatus = toBrandStatus(row.status);
  return {
    ok: true,
    view: {
      creatorDisplayName: row.displayName,
      submittedAt: row.createdAt.toISOString(),
      status: brandStatus,
      contactsShared: brandStatus === 'accepted',
    },
  };
}
