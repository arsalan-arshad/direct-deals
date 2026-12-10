/**
 * Idempotent E8 polite decline to brand.
 */
import type { DeclineEmailArgs } from '@/src/modules/briefs/decision';

import {
  claimOutboundEmail,
  markOutboundFailed,
  markOutboundSent,
} from './claim-outbound';
import {
  brandDeclinedHtml,
  brandDeclinedSubject,
  brandDeclinedText,
} from './templates/brand-declined';
import { EMAIL_TYPE_BRAND_DECLINED } from './types';

export async function sendBrandDeclined(
  args: DeclineEmailArgs,
): Promise<{ ok: true; skipped: boolean; reason?: 'duplicate' | 'suppressed' } | { ok: false; error: string }> {
  const claim = await claimOutboundEmail({
    db: args.db,
    pepper: args.pepper,
    briefId: args.briefId,
    emailType: EMAIL_TYPE_BRAND_DECLINED,
    recipientEmail: args.contactEmail,
  });

  if (!claim.claimed) {
    return { ok: true, skipped: true, reason: claim.reason };
  }

  const params = {
    contactName: args.contactName,
    creatorDisplayName: args.creatorDisplayName,
  };

  const sent = await args.mailer.send({
    to: args.contactEmail,
    subject: brandDeclinedSubject(args.creatorDisplayName),
    text: brandDeclinedText(params),
    html: brandDeclinedHtml(params),
  });

  if (!sent.ok) {
    await markOutboundFailed(args.db, claim.ledgerId, sent.error);
    return { ok: false, error: sent.error };
  }

  await markOutboundSent(args.db, claim.ledgerId, sent.providerMessageId);
  return { ok: true, skipped: false };
}
