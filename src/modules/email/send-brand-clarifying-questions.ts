/**
 * Idempotent E3 send via outbound_emails ledger (docs/EMAILS.md).
 */
import { and, eq } from 'drizzle-orm';

import { emailSuppressions, outboundEmails } from '@/src/db/schema';
import type { CreatorsDb } from '@/src/modules/creators/load-page-source';
import { hashWithPepper } from '@/src/modules/briefs/hash';

import {
  brandClarifyingQuestionsHtml,
  brandClarifyingQuestionsSubject,
  brandClarifyingQuestionsText,
} from './templates/brand-clarifying-questions';
import type { Mailer } from './types';
import { EMAIL_TYPE_BRAND_CLARIFYING_QUESTIONS } from './types';

export type SendBrandClarifyingQuestionsInput = {
  db: CreatorsDb;
  mailer: Mailer;
  pepper: string;
  briefId: string;
  contactEmail: string;
  contactName: string;
  creatorDisplayName: string;
  questions: string[];
  clarifyUrl: string;
};

export type SendBrandClarifyingQuestionsResult =
  | { ok: true; skipped: boolean; reason?: 'duplicate' | 'suppressed' }
  | { ok: false; error: string };

export async function sendBrandClarifyingQuestions(
  input: SendBrandClarifyingQuestionsInput,
): Promise<SendBrandClarifyingQuestionsResult> {
  if (input.questions.length === 0) {
    return { ok: false, error: 'no_questions' };
  }

  const recipientHash = hashWithPepper(input.contactEmail, input.pepper);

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
        emailType: EMAIL_TYPE_BRAND_CLARIFYING_QUESTIONS,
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
      emailType: EMAIL_TYPE_BRAND_CLARIFYING_QUESTIONS,
      recipientHash,
      status: 'queued',
    })
    .onConflictDoNothing()
    .returning({ id: outboundEmails.id });

  if (!claimed[0]) {
    return { ok: true, skipped: true, reason: 'duplicate' };
  }

  const subject = brandClarifyingQuestionsSubject(input.creatorDisplayName);
  const params = {
    contactName: input.contactName,
    creatorDisplayName: input.creatorDisplayName,
    questions: input.questions,
    clarifyUrl: input.clarifyUrl,
  };

  const sent = await input.mailer.send({
    to: input.contactEmail,
    subject,
    text: brandClarifyingQuestionsText(params),
    html: brandClarifyingQuestionsHtml(params),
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

export async function findClarifyingLedger(
  db: CreatorsDb,
  briefId: string,
): Promise<{ status: string } | null> {
  const rows = await db
    .select({ status: outboundEmails.status })
    .from(outboundEmails)
    .where(
      and(
        eq(outboundEmails.briefId, briefId),
        eq(outboundEmails.emailType, EMAIL_TYPE_BRAND_CLARIFYING_QUESTIONS),
      ),
    )
    .limit(1);
  return rows[0] ?? null;
}
