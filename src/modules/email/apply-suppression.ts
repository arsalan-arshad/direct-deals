/**
 * Persist hashed email suppressions from Resend webhooks (docs/EMAILS.md §2).
 */
import { emailSuppressions } from '@/src/db/schema';
import { hashWithPepper } from '@/src/modules/briefs/hash';
import type { CreatorsDb } from '@/src/modules/creators/load-page-source';

import type { SuppressionIntent } from './resend-webhook';

export type ApplySuppressionResult = {
  emailHash: string;
  reason: SuppressionIntent['reason'];
  inserted: boolean;
};

/**
 * Upsert suppression by peppered email hash. Never store raw email.
 * On conflict, keep the existing row (first reason wins).
 */
export async function applyEmailSuppression(
  db: CreatorsDb,
  pepper: string,
  intent: SuppressionIntent,
): Promise<ApplySuppressionResult> {
  const emailHash = hashWithPepper(intent.email, pepper);
  const inserted = await db
    .insert(emailSuppressions)
    .values({
      emailHash,
      reason: intent.reason,
    })
    .onConflictDoNothing()
    .returning({ emailHash: emailSuppressions.emailHash });

  return {
    emailHash,
    reason: intent.reason,
    inserted: Boolean(inserted[0]),
  };
}

export async function applyEmailSuppressions(
  db: CreatorsDb,
  pepper: string,
  intents: SuppressionIntent[],
): Promise<ApplySuppressionResult[]> {
  const results: ApplySuppressionResult[] = [];
  for (const intent of intents) {
    results.push(await applyEmailSuppression(db, pepper, intent));
  }
  return results;
}
