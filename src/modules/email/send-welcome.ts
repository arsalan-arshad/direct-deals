/**
 * Welcome email after first product-user creation (idempotent via ledger).
 */
import { and, eq } from 'drizzle-orm';

import { emailSuppressions, outboundEmails } from '@/src/db/schema';
import { hashWithPepper } from '@/src/modules/briefs/hash';
import type { CreatorsDb } from '@/src/modules/creators/load-page-source';

import {
  welcomeHtml,
  welcomeSubject,
  welcomeText,
} from './templates/welcome';
import type { Mailer } from './types';
import { EMAIL_TYPE_WELCOME } from './types';

export type SendWelcomeInput = {
  db: CreatorsDb;
  mailer: Mailer;
  pepper: string;
  email: string;
  appOrigin: string;
};

export type SendWelcomeResult =
  | { ok: true; skipped: boolean; reason?: 'duplicate' | 'suppressed' }
  | { ok: false; error: string };

export async function sendWelcomeEmail(
  input: SendWelcomeInput,
): Promise<SendWelcomeResult> {
  const recipientHash = hashWithPepper(input.email, input.pepper);

  const suppressed = await input.db
    .select({ emailHash: emailSuppressions.emailHash })
    .from(emailSuppressions)
    .where(eq(emailSuppressions.emailHash, recipientHash))
    .limit(1);
  if (suppressed[0]) {
    return { ok: true, skipped: true, reason: 'suppressed' };
  }

  const prior = await input.db
    .select({ id: outboundEmails.id, status: outboundEmails.status })
    .from(outboundEmails)
    .where(
      and(
        eq(outboundEmails.emailType, EMAIL_TYPE_WELCOME),
        eq(outboundEmails.recipientHash, recipientHash),
      ),
    )
    .limit(1);

  if (prior[0]) {
    return { ok: true, skipped: true, reason: 'duplicate' };
  }

  const claimed = await input.db
    .insert(outboundEmails)
    .values({
      briefId: null,
      creatorId: null,
      emailType: EMAIL_TYPE_WELCOME,
      recipientHash,
      status: 'queued',
    })
    .returning({ id: outboundEmails.id });

  if (!claimed[0]) {
    return { ok: true, skipped: true, reason: 'duplicate' };
  }

  const sent = await input.mailer.send({
    to: input.email,
    subject: welcomeSubject(),
    text: welcomeText({ appOrigin: input.appOrigin }),
    html: welcomeHtml({ appOrigin: input.appOrigin }),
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
