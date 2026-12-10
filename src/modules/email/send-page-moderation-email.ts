/**
 * E12/E13 page approved / rejected via outbound_emails ledger (docs/EMAILS.md).
 * Domain module: no Next.js imports.
 */
import { and, eq, inArray, isNull } from 'drizzle-orm';

import { emailSuppressions, outboundEmails } from '@/src/db/schema';
import { hashWithPepper } from '@/src/modules/briefs/hash';
import type { CreatorsDb } from '@/src/modules/creators/load-page-source';

import {
  pageApprovedHtml,
  pageApprovedSubject,
  pageApprovedText,
} from './templates/page-approved';
import {
  pageRejectedHtml,
  pageRejectedSubject,
  pageRejectedText,
} from './templates/page-rejected';
import type { Mailer } from './types';
import {
  EMAIL_TYPE_PAGE_APPROVED,
  EMAIL_TYPE_PAGE_REJECTED,
} from './types';

export type PageModerationEmailKind = 'page_approved' | 'page_rejected';

async function claimPageModerationEmail(input: {
  db: CreatorsDb;
  pepper: string;
  emailType: PageModerationEmailKind;
  recipientEmail: string;
  creatorId: string;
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

  const existing = await input.db
    .select({ id: outboundEmails.id, status: outboundEmails.status })
    .from(outboundEmails)
    .where(
      and(
        eq(outboundEmails.creatorId, input.creatorId),
        eq(outboundEmails.emailType, input.emailType),
        eq(outboundEmails.recipientHash, recipientHash),
        isNull(outboundEmails.briefId),
        inArray(outboundEmails.status, ['queued', 'sent']),
      ),
    )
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

/**
 * Clear prior page_approved ledger rows so a later re-approve after suspend can send again.
 * Idempotent double-click still blocked while a queued/sent row exists.
 */
export async function clearPageApprovedLedgerForCreator(
  db: CreatorsDb,
  creatorId: string,
): Promise<void> {
  await db
    .delete(outboundEmails)
    .where(
      and(
        eq(outboundEmails.creatorId, creatorId),
        eq(outboundEmails.emailType, EMAIL_TYPE_PAGE_APPROVED),
        isNull(outboundEmails.briefId),
      ),
    );
}

/** Clear prior page_rejected rows so a later reject (after approve) can email again. */
export async function clearPageRejectedLedgerForCreator(
  db: CreatorsDb,
  creatorId: string,
): Promise<void> {
  await db
    .delete(outboundEmails)
    .where(
      and(
        eq(outboundEmails.creatorId, creatorId),
        eq(outboundEmails.emailType, EMAIL_TYPE_PAGE_REJECTED),
        isNull(outboundEmails.briefId),
      ),
    );
}

export async function sendPageApprovedEmail(input: {
  db: CreatorsDb;
  mailer: Mailer;
  pepper: string;
  creatorId: string;
  recipientEmail: string;
  displayName: string;
  handle: string;
  pageUrl: string;
}): Promise<{ sent: boolean; skipped: boolean; reason?: string }> {
  const claim = await claimPageModerationEmail({
    db: input.db,
    pepper: input.pepper,
    emailType: EMAIL_TYPE_PAGE_APPROVED,
    recipientEmail: input.recipientEmail,
    creatorId: input.creatorId,
  });

  if (!claim.claimed) {
    return { sent: false, skipped: true, reason: claim.reason };
  }

  const params = {
    displayName: input.displayName,
    handle: input.handle,
    pageUrl: input.pageUrl,
  };

  const sent = await input.mailer.send({
    to: input.recipientEmail,
    subject: pageApprovedSubject(input.displayName),
    text: pageApprovedText(params),
    html: pageApprovedHtml(params),
  });

  if (!sent.ok) {
    await input.db
      .update(outboundEmails)
      .set({
        status: 'failed',
        providerErrorCode: sent.error.slice(0, 200),
      })
      .where(eq(outboundEmails.id, claim.ledgerId));
    return { sent: false, skipped: false, reason: sent.error };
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

export async function sendPageRejectedEmail(input: {
  db: CreatorsDb;
  mailer: Mailer;
  pepper: string;
  creatorId: string;
  recipientEmail: string;
  displayName: string;
  handle: string;
  reason: string;
  appOrigin: string;
}): Promise<{ sent: boolean; skipped: boolean; reason?: string }> {
  const claim = await claimPageModerationEmail({
    db: input.db,
    pepper: input.pepper,
    emailType: EMAIL_TYPE_PAGE_REJECTED,
    recipientEmail: input.recipientEmail,
    creatorId: input.creatorId,
  });

  if (!claim.claimed) {
    return { sent: false, skipped: true, reason: claim.reason };
  }

  const params = {
    displayName: input.displayName,
    handle: input.handle,
    reason: input.reason,
    appOrigin: input.appOrigin,
  };

  const sent = await input.mailer.send({
    to: input.recipientEmail,
    subject: pageRejectedSubject(input.displayName),
    text: pageRejectedText(params),
    html: pageRejectedHtml(params),
  });

  if (!sent.ok) {
    await input.db
      .update(outboundEmails)
      .set({
        status: 'failed',
        providerErrorCode: sent.error.slice(0, 200),
      })
      .where(eq(outboundEmails.id, claim.ledgerId));
    return { sent: false, skipped: false, reason: sent.error };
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
