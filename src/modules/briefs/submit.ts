/**
 * Create a brand brief after eligibility, validation, and rate limits.
 * Domain module: no Next.js imports. Caller triggers Gatekeeper via runBriefScreening.
 */
import { and, eq } from 'drizzle-orm';

import { auditEvents, briefs, packages } from '@/src/db/schema';
import type { CreatorsDb } from '@/src/modules/creators/load-page-source';

import { budgetRangeBounds } from './budget-ranges';
import { getBriefEligibilityByHandle } from './eligibility';
import { emailDomain } from './hash';
import { normaliseHttpUrl } from './normalise';
import type { BriefSubmitInput } from './schema';
import { generateStatusToken, hashStatusToken } from './tokens';

export type SubmitBriefResult =
  | {
      ok: true;
      briefId: string;
      statusToken: string;
      creatorDisplayName: string;
      agencyName: string | null;
      contactName: string;
      contactEmail: string;
    }
  | {
      ok: false;
      code: 'creator_not_found' | 'briefs_disabled' | 'invalid_package' | 'unavailable';
    };

export type SubmitBriefDeps = {
  db: CreatorsDb;
  /** Already-validated + honeypot-cleared payload. */
  input: BriefSubmitInput;
  submitterIpHash: string | null;
  /** Optional display/agency context (caller may load via public page). */
  creatorDisplayName?: string;
  agencyName?: string | null;
};

/**
 * Insert brief + status token hash + audit event.
 * Caller is responsible for rate limits, honeypot, and queuing E2.
 */
export async function submitBrief(deps: SubmitBriefDeps): Promise<SubmitBriefResult> {
  const { db, input, submitterIpHash } = deps;

  const eligibility = await getBriefEligibilityByHandle(db, input.creatorHandle);
  if (!eligibility.ok) {
    return { ok: false, code: eligibility.code };
  }

  if (input.packageId) {
    const pkgRows = await db
      .select({ id: packages.id })
      .from(packages)
      .where(
        and(
          eq(packages.id, input.packageId),
          eq(packages.creatorId, eligibility.creatorId),
          eq(packages.isActive, true),
        ),
      )
      .limit(1);
    if (!pkgRows[0]) {
      return { ok: false, code: 'invalid_package' };
    }
  }

  const website = normaliseHttpUrl(input.brandWebsiteUrl);
  if (!website) {
    // Schema should have caught this; treat as validation at the edge.
    return { ok: false, code: 'creator_not_found' };
  }
  const product =
    input.productUrl && input.productUrl.length > 0
      ? normaliseHttpUrl(input.productUrl)
      : null;

  const bounds = budgetRangeBounds(input.budgetRange, eligibility.currency);
  const rawToken = generateStatusToken();
  const statusTokenHash = hashStatusToken(rawToken);
  const domain = emailDomain(input.contactEmail);

  const [row] = await db
    .insert(briefs)
    .values({
      creatorId: eligibility.creatorId,
      packageId: input.packageId,
      brandName: input.brandName,
      brandWebsiteUrl: website,
      contactName: input.contactName,
      contactEmail: input.contactEmail,
      contactEmailDomain: domain || 'unknown',
      campaignStart: input.campaignStart,
      campaignEnd: input.campaignEnd,
      campaignFlexible: input.campaignFlexible,
      budgetRange: input.budgetRange,
      budgetRangeMinMinor: bounds.minMinor,
      budgetRangeMaxMinor: bounds.maxMinor,
      budgetCurrency: bounds.currency,
      productUrl: product,
      message: input.message,
      consentShareContact: true,
      status: 'new',
      screeningState: 'pending',
      statusTokenHash,
      submitterIpHash,
    })
    .returning({ id: briefs.id });

  if (!row) {
    return { ok: false, code: 'creator_not_found' };
  }

  await db.insert(auditEvents).values({
    entityType: 'brief',
    entityId: row.id,
    action: 'brief.submitted',
    actorType: 'brand',
    metadata: {
      creatorId: eligibility.creatorId,
      packageId: input.packageId,
      budgetRange: input.budgetRange,
    },
  });

  return {
    ok: true,
    briefId: row.id,
    statusToken: rawToken,
    creatorDisplayName: deps.creatorDisplayName ?? eligibility.handle,
    agencyName: deps.agencyName ?? null,
    contactName: input.contactName,
    contactEmail: input.contactEmail,
  };
}
