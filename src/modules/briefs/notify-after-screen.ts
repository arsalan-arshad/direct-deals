/**
 * After screening reaches screened | needs_review, notify creator/agency (E4/E5).
 * Not sent while awaiting_brand_answers. Domain module: no Next.js.
 */
import { eq } from 'drizzle-orm';

import { briefs, packages } from '@/src/db/schema';
import type { CreatorsDb } from '@/src/modules/creators/load-page-source';
import { sendNewBriefNotifications } from '@/src/modules/email/send-new-brief-notifications';
import type { Mailer } from '@/src/modules/email/types';
import type { ScreeningOutcome } from '@/src/modules/gatekeeper';

import { budgetRangeLabel } from './budget-ranges';
import { loadIntroContacts } from './detail';

function campaignDatesLabel(input: {
  campaignStart: string | null;
  campaignEnd: string | null;
  campaignFlexible: boolean;
}): string {
  if (input.campaignFlexible) return 'Flexible';
  if (input.campaignStart && input.campaignEnd) {
    return `${input.campaignStart} – ${input.campaignEnd}`;
  }
  if (input.campaignStart) return input.campaignStart;
  return 'Not specified';
}

export async function notifyCreatorAgencyNewBrief(input: {
  db: CreatorsDb;
  mailer: Mailer;
  pepper: string;
  appOrigin: string;
  briefId: string;
  screeningState: 'screened' | 'needs_review' | 'awaiting_brand_answers';
  outcome: ScreeningOutcome;
}): Promise<void> {
  if (input.screeningState === 'awaiting_brand_answers') {
    return;
  }

  const rows = await input.db
    .select({
      id: briefs.id,
      creatorId: briefs.creatorId,
      brandName: briefs.brandName,
      brandWebsiteUrl: briefs.brandWebsiteUrl,
      packageId: briefs.packageId,
      campaignStart: briefs.campaignStart,
      campaignEnd: briefs.campaignEnd,
      campaignFlexible: briefs.campaignFlexible,
      budgetRange: briefs.budgetRange,
      latestScore: briefs.latestScore,
      latestSummary: briefs.latestSummary,
    })
    .from(briefs)
    .where(eq(briefs.id, input.briefId))
    .limit(1);

  const brief = rows[0];
  if (!brief) return;

  let packageTitle: string | null = null;
  if (brief.packageId) {
    const pkg = await input.db
      .select({ title: packages.title })
      .from(packages)
      .where(eq(packages.id, brief.packageId))
      .limit(1);
    packageTitle = pkg[0]?.title ?? null;
  }

  const contacts = await loadIntroContacts(input.db, brief.creatorId);
  const origin = input.appOrigin.replace(/\/$/, '');
  const dashboardBriefUrl = `${origin}/dashboard/briefs/${brief.id}`;

  const flags = input.outcome.result?.flags ?? [];
  const noGoCategories =
    input.outcome.deterministic.noGoMatch.categories ?? [];

  const scoreOrUnavailable =
    input.screeningState === 'needs_review' || brief.latestScore == null
      ? 'Unavailable'
      : String(brief.latestScore);

  await sendNewBriefNotifications({
    db: input.db,
    mailer: input.mailer,
    pepper: input.pepper,
    briefId: brief.id,
    creatorId: brief.creatorId,
    brandName: brief.brandName,
    brandWebsiteUrl: brief.brandWebsiteUrl,
    creatorDisplayName: contacts.creatorDisplayName,
    packageTitleOrNotSure: packageTitle ?? 'Not sure',
    campaignDatesOrFlexible: campaignDatesLabel({
      campaignStart: brief.campaignStart,
      campaignEnd: brief.campaignEnd,
      campaignFlexible: brief.campaignFlexible,
    }),
    budgetRangeLabel: budgetRangeLabel(brief.budgetRange),
    scoreOrUnavailable,
    summary: brief.latestSummary ?? input.outcome.finalSummary,
    flags: [...flags],
    noGoCategories,
    dashboardBriefUrl,
    creatorOwner: contacts.owner,
    agencyMembers: contacts.agencyMembers,
  });
}
