/**
 * Shared outbound_emails claim + suppression check (docs/EMAILS.md §2).
 */
import { eq } from 'drizzle-orm';

import { emailSuppressions, outboundEmails } from '@/src/db/schema';
import type { CreatorsDb } from '@/src/modules/creators/load-page-source';
import { hashWithPepper } from '@/src/modules/briefs/hash';

export type ClaimOutboundResult =
  | { ok: true; claimed: true; ledgerId: string; recipientHash: string }
  | {
      ok: true;
      claimed: false;
      reason: 'duplicate' | 'suppressed';
      recipientHash: string;
    };

export async function claimOutboundEmail(input: {
  db: CreatorsDb;
  pepper: string;
  briefId: string;
  emailType: string;
  recipientEmail: string;
  creatorId?: string | null;
}): Promise<ClaimOutboundResult> {
  const recipientHash = hashWithPepper(input.recipientEmail, input.pepper);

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
        creatorId: input.creatorId ?? null,
        emailType: input.emailType,
        recipientHash,
        status: 'suppressed',
      })
      .onConflictDoNothing();
    return {
      ok: true,
      claimed: false,
      reason: 'suppressed',
      recipientHash,
    };
  }

  const claimed = await input.db
    .insert(outboundEmails)
    .values({
      briefId: input.briefId,
      creatorId: input.creatorId ?? null,
      emailType: input.emailType,
      recipientHash,
      status: 'queued',
    })
    .onConflictDoNothing()
    .returning({ id: outboundEmails.id });

  if (!claimed[0]) {
    return {
      ok: true,
      claimed: false,
      reason: 'duplicate',
      recipientHash,
    };
  }

  return {
    ok: true,
    claimed: true,
    ledgerId: claimed[0].id,
    recipientHash,
  };
}

export async function markOutboundSent(
  db: CreatorsDb,
  ledgerId: string,
  providerMessageId: string | null,
): Promise<void> {
  await db
    .update(outboundEmails)
    .set({
      status: 'sent',
      providerMessageId,
      sentAt: new Date(),
    })
    .where(eq(outboundEmails.id, ledgerId));
}

export async function markOutboundFailed(
  db: CreatorsDb,
  ledgerId: string,
  providerErrorCode?: string | null,
): Promise<void> {
  await db
    .update(outboundEmails)
    .set({
      status: 'failed',
      providerErrorCode: providerErrorCode?.slice(0, 200) || null,
    })
    .where(eq(outboundEmails.id, ledgerId));
}
