/**
 * Whether a creator page may accept brand briefs (docs/API_ROUTES.md §3).
 * Domain module: no Next.js imports.
 */
import { eq } from 'drizzle-orm';

import { isMissingSchemaObjectError } from '@/src/db/pg-errors';
import { creators } from '@/src/db/schema';
import type { CreatorsDb } from '@/src/modules/creators/load-page-source';
import { normaliseHandle, validateHandle } from '@/src/modules/creators/handles';

export type BriefEligibility =
  | { ok: true; creatorId: string; handle: string; currency: string }
  | { ok: false; code: 'creator_not_found' | 'briefs_disabled' | 'unavailable' };

/**
 * Reject unpublished / pending pages as not found (no existence leak).
 * Demo pages and live pages with briefs off → briefs_disabled.
 * Live/unlisted + briefs_enabled required (API_ROUTES step 2).
 */
export function evaluateBriefEligibility(input: {
  visibility: string;
  briefsEnabled: boolean;
  creatorId: string;
  handle: string;
  currency?: string | null;
}): BriefEligibility {
  // Demo is never public; brands that know the handle still get briefs_disabled
  // (docs/API_ROUTES.md + DEMO_PAGES), not a soft "page missing" for seeded demos.
  if (input.visibility === 'demo_private') {
    return { ok: false, code: 'briefs_disabled' };
  }

  const publicOk = input.visibility === 'live' || input.visibility === 'unlisted';
  if (!publicOk) {
    // draft / pending_review / unknown → treat as missing
    return { ok: false, code: 'creator_not_found' };
  }

  if (!input.briefsEnabled) {
    return { ok: false, code: 'briefs_disabled' };
  }

  const currency =
    input.currency?.trim().toUpperCase().match(/^[A-Z]{3}$/)?.[0] ?? 'AUD';

  return {
    ok: true,
    creatorId: input.creatorId,
    handle: input.handle,
    currency,
  };
}

/**
 * Load creator by handle and evaluate brief eligibility.
 * Missing schema (e.g. creators.currency) → unavailable (never throw).
 */
export async function getBriefEligibilityByHandle(
  db: CreatorsDb,
  handleRaw: string,
): Promise<BriefEligibility> {
  const validated = validateHandle(handleRaw);
  if (!validated.ok) return { ok: false, code: 'creator_not_found' };
  const handle = normaliseHandle(validated.handle);

  try {
    const rows = await db
      .select({
        id: creators.id,
        handle: creators.handle,
        visibility: creators.visibility,
        briefsEnabled: creators.briefsEnabled,
        currency: creators.currency,
      })
      .from(creators)
      .where(eq(creators.handle, handle))
      .limit(1);

    const creator = rows[0];
    if (!creator) return { ok: false, code: 'creator_not_found' };

    return evaluateBriefEligibility({
      visibility: creator.visibility,
      briefsEnabled: creator.briefsEnabled,
      creatorId: creator.id,
      handle: creator.handle,
      currency: creator.currency,
    });
  } catch (error) {
    if (isMissingSchemaObjectError(error)) {
      console.warn('[briefs] eligibility_schema_unavailable', {
        code: 'schema_unavailable',
      });
      return { ok: false, code: 'unavailable' };
    }
    throw error;
  }
}
