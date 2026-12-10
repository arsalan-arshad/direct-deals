/**
 * E10 invite send helper (agency member + creator link).
 * Domain module: no Next.js imports. Console mailer when RESEND empty.
 */
import { and, eq, isNull } from 'drizzle-orm';

import { emailSuppressions, outboundEmails } from '@/src/db/schema';
import { hashWithPepper } from '@/src/modules/briefs/hash';
import type { CreatorsDb } from '@/src/modules/creators/load-page-source';
import {
  agencyInviteHtml,
  agencyInviteSubject,
  agencyInviteText,
} from '@/src/modules/email/templates/agency-invite';
import type { Mailer } from '@/src/modules/email/types';
import {
  EMAIL_TYPE_AGENCY_INVITE,
  EMAIL_TYPE_CREATOR_LINK_INVITE,
} from '@/src/modules/email/types';

export type InviteEmailKind = 'agency_invite' | 'creator_link_invite';

async function claimInviteEmail(input: {
  db: CreatorsDb;
  pepper: string;
  emailType: InviteEmailKind;
  recipientEmail: string;
  creatorId: string | null;
}): Promise<
  | { ok: true; claimed: true; ledgerId: string }
  | { ok: true; claimed: false; reason: 'duplicate' | 'suppressed' }
> {
  const recipientHash = hashWithPepper(input.recipientEmail, input.pepper);

  const suppressed = await input.db
    .select({ emailHash: emailSuppressions.emailHash })
    .from(emailSuppressions)
    .where(eq(emailSuppressions.emailHash, recipientHash))
    .limit(1);

  if (suppressed[0]) {
    await input.db.insert(outboundEmails).values({
      briefId: null,
      creatorId: input.creatorId,
      emailType: input.emailType,
      recipientHash,
      status: 'suppressed',
    });
    return { ok: true, claimed: false, reason: 'suppressed' };
  }

  const existingConditions = [
    eq(outboundEmails.emailType, input.emailType),
    eq(outboundEmails.recipientHash, recipientHash),
    isNull(outboundEmails.briefId),
  ];
  if (input.creatorId) {
    existingConditions.push(eq(outboundEmails.creatorId, input.creatorId));
  } else {
    existingConditions.push(isNull(outboundEmails.creatorId));
  }

  const existing = await input.db
    .select({ id: outboundEmails.id })
    .from(outboundEmails)
    .where(and(...existingConditions))
    .limit(1);

  if (existing[0]) {
    return { ok: true, claimed: false, reason: 'duplicate' };
  }

  const claimed = await input.db
    .insert(outboundEmails)
    .values({
      briefId: null,
      creatorId: input.creatorId,
      emailType: input.emailType,
      recipientHash,
      status: 'queued',
    })
    .returning({ id: outboundEmails.id });

  if (!claimed[0]) {
    return { ok: true, claimed: false, reason: 'duplicate' };
  }

  return { ok: true, claimed: true, ledgerId: claimed[0].id };
}

export async function sendAgencyInviteEmail(input: {
  db: CreatorsDb;
  mailer: Mailer;
  pepper: string;
  kind: InviteEmailKind;
  recipientEmail: string;
  inviterName: string;
  agencyName: string;
  inviteUrl: string;
  creatorId?: string | null;
}): Promise<{ sent: boolean; skipped: boolean }> {
  const emailType =
    input.kind === 'agency_invite'
      ? EMAIL_TYPE_AGENCY_INVITE
      : EMAIL_TYPE_CREATOR_LINK_INVITE;

  const claim = await claimInviteEmail({
    db: input.db,
    pepper: input.pepper,
    emailType,
    recipientEmail: input.recipientEmail,
    creatorId: input.creatorId ?? null,
  });

  if (!claim.claimed) {
    return { sent: false, skipped: true };
  }

  const params = {
    inviterName: input.inviterName,
    agencyName: input.agencyName,
    inviteUrl: input.inviteUrl,
  };

  const sent = await input.mailer.send({
    to: input.recipientEmail,
    subject: agencyInviteSubject(params.inviterName, params.agencyName),
    text: agencyInviteText(params),
    html: agencyInviteHtml(params),
  });

  if (!sent.ok) {
    await input.db
      .update(outboundEmails)
      .set({
        status: 'failed',
        providerErrorCode: sent.error.slice(0, 200),
      })
      .where(eq(outboundEmails.id, claim.ledgerId));
    return { sent: false, skipped: false };
  }

  await input.db
    .update(outboundEmails)
    .set({
      status: 'sent',
      providerMessageId: sent.providerMessageId,
      providerErrorCode: null,
      sentAt: new Date(),
    })
    .where(eq(outboundEmails.id, claim.ledgerId));

  return { sent: true, skipped: false };
}
