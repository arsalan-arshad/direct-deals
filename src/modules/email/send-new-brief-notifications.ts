/**
 * Idempotent E4 (creator) + E5 (agency) after screening finishes.
 */
import type { CreatorsDb } from '@/src/modules/creators/load-page-source';

import {
  claimOutboundEmail,
  markOutboundFailed,
  markOutboundSent,
} from './claim-outbound';
import {
  formatFlagsLine,
  newBriefHtml,
  newBriefSubject,
  newBriefText,
} from './templates/new-brief';
import type { Mailer } from './types';
import {
  EMAIL_TYPE_AGENCY_NEW_BRIEF,
  EMAIL_TYPE_CREATOR_NEW_BRIEF,
} from './types';

export type NewBriefNotifyRecipient = {
  name: string | null;
  email: string;
};

export type SendNewBriefNotificationsInput = {
  db: CreatorsDb;
  mailer: Mailer;
  pepper: string;
  briefId: string;
  creatorId: string;
  brandName: string;
  brandWebsiteUrl: string;
  creatorDisplayName: string;
  packageTitleOrNotSure: string;
  campaignDatesOrFlexible: string;
  budgetRangeLabel: string;
  scoreOrUnavailable: string;
  summary: string;
  flags: string[];
  noGoCategories?: string[];
  dashboardBriefUrl: string;
  creatorOwner: NewBriefNotifyRecipient | null;
  agencyMembers: NewBriefNotifyRecipient[];
};

export type SendNewBriefNotificationsResult = {
  creator: { sent: number; skipped: number };
  agency: { sent: number; skipped: number };
};

async function sendOne(input: {
  db: CreatorsDb;
  mailer: Mailer;
  pepper: string;
  briefId: string;
  creatorId: string;
  emailType: string;
  recipient: NewBriefNotifyRecipient;
  params: Parameters<typeof newBriefText>[0];
  subject: string;
}): Promise<'sent' | 'skipped' | 'failed'> {
  const claim = await claimOutboundEmail({
    db: input.db,
    pepper: input.pepper,
    briefId: input.briefId,
    creatorId: input.creatorId,
    emailType: input.emailType,
    recipientEmail: input.recipient.email,
  });

  if (!claim.claimed) return 'skipped';

  const sent = await input.mailer.send({
    to: input.recipient.email,
    subject: input.subject,
    text: newBriefText(input.params),
    html: newBriefHtml(input.params),
  });

  if (!sent.ok) {
    await markOutboundFailed(input.db, claim.ledgerId, sent.error);
    return 'failed';
  }

  await markOutboundSent(input.db, claim.ledgerId, sent.providerMessageId);
  return 'sent';
}

export async function sendNewBriefNotifications(
  input: SendNewBriefNotificationsInput,
): Promise<SendNewBriefNotificationsResult> {
  const flagsLine = formatFlagsLine(input.flags, input.noGoCategories ?? []);
  const subject = newBriefSubject(input.brandName, input.creatorDisplayName);

  const result = {
    creator: { sent: 0, skipped: 0 },
    agency: { sent: 0, skipped: 0 },
  };

  if (input.creatorOwner) {
    const params = {
      recipientName:
        input.creatorOwner.name?.trim() || input.creatorDisplayName,
      brandName: input.brandName,
      brandWebsiteUrl: input.brandWebsiteUrl,
      creatorDisplayName: input.creatorDisplayName,
      packageTitleOrNotSure: input.packageTitleOrNotSure,
      campaignDatesOrFlexible: input.campaignDatesOrFlexible,
      budgetRangeLabel: input.budgetRangeLabel,
      scoreOrUnavailable: input.scoreOrUnavailable,
      summary: input.summary,
      flagsLine,
      dashboardBriefUrl: input.dashboardBriefUrl,
    };
    const outcome = await sendOne({
      db: input.db,
      mailer: input.mailer,
      pepper: input.pepper,
      briefId: input.briefId,
      creatorId: input.creatorId,
      emailType: EMAIL_TYPE_CREATOR_NEW_BRIEF,
      recipient: input.creatorOwner,
      params,
      subject,
    });
    if (outcome === 'sent') result.creator.sent += 1;
    else result.creator.skipped += 1;
  }

  const seen = new Set<string>();
  if (input.creatorOwner) {
    seen.add(input.creatorOwner.email.trim().toLowerCase());
  }

  for (const member of input.agencyMembers) {
    const key = member.email.trim().toLowerCase();
    if (!key || seen.has(key)) {
      result.agency.skipped += 1;
      continue;
    }
    seen.add(key);

    const params = {
      recipientName: member.name?.trim() || 'there',
      brandName: input.brandName,
      brandWebsiteUrl: input.brandWebsiteUrl,
      creatorDisplayName: input.creatorDisplayName,
      packageTitleOrNotSure: input.packageTitleOrNotSure,
      campaignDatesOrFlexible: input.campaignDatesOrFlexible,
      budgetRangeLabel: input.budgetRangeLabel,
      scoreOrUnavailable: input.scoreOrUnavailable,
      summary: input.summary,
      flagsLine,
      dashboardBriefUrl: input.dashboardBriefUrl,
    };
    const outcome = await sendOne({
      db: input.db,
      mailer: input.mailer,
      pepper: input.pepper,
      briefId: input.briefId,
      creatorId: input.creatorId,
      emailType: EMAIL_TYPE_AGENCY_NEW_BRIEF,
      recipient: member,
      params,
      subject,
    });
    if (outcome === 'sent') result.agency.sent += 1;
    else result.agency.skipped += 1;
  }

  return result;
}
