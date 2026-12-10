/**
 * Idempotent E6 (brand) + E7 (creator/agency) on Accept.
 */
import type { IntroEmailArgs } from '@/src/modules/briefs/decision';

import {
  claimOutboundEmail,
  markOutboundFailed,
  markOutboundSent,
} from './claim-outbound';
import { agencySuffixFor } from './templates/brand-under-review';
import {
  introAcceptedBrandHtml,
  introAcceptedBrandSubject,
  introAcceptedBrandText,
} from './templates/intro-accepted-brand';
import {
  introAcceptedCreatorHtml,
  introAcceptedCreatorSubject,
  introAcceptedCreatorText,
} from './templates/intro-accepted-creator';
import {
  EMAIL_TYPE_INTRO_ACCEPTED_BRAND,
  EMAIL_TYPE_INTRO_ACCEPTED_CREATOR,
} from './types';

export async function sendIntroAcceptedEmails(
  args: IntroEmailArgs,
): Promise<{ brand: boolean; creatorSent: number }> {
  let brandSent = false;
  let creatorSent = 0;

  const brandClaim = await claimOutboundEmail({
    db: args.db,
    pepper: args.pepper,
    briefId: args.briefId,
    emailType: EMAIL_TYPE_INTRO_ACCEPTED_BRAND,
    recipientEmail: args.brand.contactEmail,
  });

  if (brandClaim.claimed) {
    const agencySuffix = agencySuffixFor(args.agencyName);
    const params = {
      contactName: args.brand.contactName,
      creatorDisplayName: args.creatorDisplayName,
      agencySuffix,
      creatorOrAgencyContactName: args.creatorOrAgencyContactName,
      creatorOrAgencyContactEmail: args.creatorOrAgencyContactEmail,
      packageTitleOrNotSure: args.packageTitle ?? 'Not sure',
      campaignDatesOrFlexible: args.campaignDatesLabel,
    };
    const sent = await args.mailer.send({
      to: args.brand.contactEmail,
      subject: introAcceptedBrandSubject(args.creatorDisplayName),
      text: introAcceptedBrandText(params),
      html: introAcceptedBrandHtml(params),
    });
    if (sent.ok) {
      await markOutboundSent(args.db, brandClaim.ledgerId, sent.providerMessageId);
      brandSent = true;
    } else {
      await markOutboundFailed(args.db, brandClaim.ledgerId, sent.error);
    }
  }

  for (const recipient of args.creatorRecipients) {
    const claim = await claimOutboundEmail({
      db: args.db,
      pepper: args.pepper,
      briefId: args.briefId,
      emailType: EMAIL_TYPE_INTRO_ACCEPTED_CREATOR,
      recipientEmail: recipient.email,
    });
    if (!claim.claimed) continue;

    const params = {
      recipientName: recipient.name?.trim() || args.creatorDisplayName,
      brandName: args.brand.brandName,
      contactName: args.brand.contactName,
      contactEmail: args.brand.contactEmail,
      brandWebsiteUrl: args.brand.brandWebsiteUrl,
      packageTitleOrNotSure: args.packageTitle ?? 'Not sure',
      campaignDatesOrFlexible: args.campaignDatesLabel,
      budgetRangeLabel: args.budgetRangeLabel,
    };
    const sent = await args.mailer.send({
      to: recipient.email,
      subject: introAcceptedCreatorSubject(args.brand.brandName),
      text: introAcceptedCreatorText(params),
      html: introAcceptedCreatorHtml(params),
    });
    if (sent.ok) {
      await markOutboundSent(args.db, claim.ledgerId, sent.providerMessageId);
      creatorSent += 1;
    } else {
      await markOutboundFailed(args.db, claim.ledgerId, sent.error);
    }
  }

  return { brand: brandSent, creatorSent };
}
