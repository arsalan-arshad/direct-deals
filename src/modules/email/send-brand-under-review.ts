/**
 * Idempotent E2 send via outbound_emails ledger (docs/EMAILS.md §2).
 */
import { and, eq } from 'drizzle-orm';

import { emailSuppressions, outboundEmails } from '@/src/db/schema';
import type { CreatorsDb } from '@/src/modules/creators/load-page-source';
import { hashWithPepper } from '@/src/modules/briefs/hash';
import {
  consumeRateLimit,
  outboundEmailRecipientDailyBucketKey,
} from '@/src/modules/briefs/rate-limit';

import {
  agencySuffixFor,
  brandUnderReviewHtml,
  brandUnderReviewSubject,
  brandUnderReviewText,
} from './templates/brand-under-review';
import type { Mailer } from './types';
import { EMAIL_TYPE_BRAND_UNDER_REVIEW } from './types';

export type SendBrandUnderReviewInput = {
  db: CreatorsDb;
  mailer: Mailer;
  pepper: string;
  briefId: string;
  contactEmail: string;
  contactName: string;
  creatorDisplayName: string;
  agencyName: string | null;
  statusUrl: string;
  appOrigin: string;
  /** Cap outbound emails per recipient per day (default 30). */
  recipientDailyLimit?: number;
};

export type SendBrandUnderReviewResult =
  | { ok: true; skipped: boolean; reason?: 'duplicate' | 'suppressed' }
  | { ok: false; error: string };

export async function sendBrandUnderReview(
  input: SendBrandUnderReviewInput,
): Promise<SendBrandUnderReviewResult> {
  const recipientHash = hashWithPepper(input.contactEmail, input.pepper);

  const dailyCap = await consumeRateLimit(input.db, {
    bucketKey: outboundEmailRecipientDailyBucketKey(recipientHash),
    limit: input.recipientDailyLimit ?? 30,
    windowMs: 24 * 60 * 60 * 1000,
  });
  if (!dailyCap.ok) {
    return { ok: true, skipped: true, reason: 'suppressed' };
  }

  const suppressed = await input.db
    .select({ emailHash: emailSuppressions.emailHash })
    .from(emailSuppressions)
    .where(eq(emailSuppressions.emailHash, recipientHash))
    .limit(1);
  if (suppressed[0]) {
    await input.db
      .insert(outboundEmails)
      .values({
        briefId: input.briefId,
        emailType: EMAIL_TYPE_BRAND_UNDER_REVIEW,
        recipientHash,
        status: 'suppressed',
      })
      .onConflictDoNothing();
    return { ok: true, skipped: true, reason: 'suppressed' };
  }

  const claimed = await input.db
    .insert(outboundEmails)
    .values({
      briefId: input.briefId,
      emailType: EMAIL_TYPE_BRAND_UNDER_REVIEW,
      recipientHash,
      status: 'queued',
    })
    .onConflictDoNothing()
    .returning({ id: outboundEmails.id });

  if (!claimed[0]) {
    return { ok: true, skipped: true, reason: 'duplicate' };
  }

  const agencySuffix = agencySuffixFor(input.agencyName);
  const subject = brandUnderReviewSubject(input.creatorDisplayName);
  const params = {
    contactName: input.contactName,
    creatorDisplayName: input.creatorDisplayName,
    agencySuffix,
    statusUrl: input.statusUrl,
  };

  const sent = await input.mailer.send({
    to: input.contactEmail,
    subject,
    text: brandUnderReviewText(params),
    html: brandUnderReviewHtml(params),
  });

  if (!sent.ok) {
    await input.db
      .update(outboundEmails)
      .set({
        status: 'failed',
        providerErrorCode: sent.error.slice(0, 200),
      })
      .where(eq(outboundEmails.id, claimed[0].id));
    return { ok: false, error: sent.error };
  }

  await input.db
    .update(outboundEmails)
    .set({
      status: 'sent',
      providerMessageId: sent.providerMessageId,
      providerErrorCode: null,
      sentAt: new Date(),
    })
    .where(eq(outboundEmails.id, claimed[0].id));

  return { ok: true, skipped: false };
}

/** Test helper: find ledger row without exposing email. */
export async function findUnderReviewLedger(
  db: CreatorsDb,
  briefId: string,
): Promise<{ status: string } | null> {
  const rows = await db
    .select({ status: outboundEmails.status })
    .from(outboundEmails)
    .where(
      and(
        eq(outboundEmails.briefId, briefId),
        eq(outboundEmails.emailType, EMAIL_TYPE_BRAND_UNDER_REVIEW),
      ),
    )
    .limit(1);
  return rows[0] ?? null;
}
