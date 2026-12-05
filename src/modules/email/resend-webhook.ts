/**
 * Parse Resend bounce/complaint webhook events into suppression intents.
 * Domain module: no Next.js imports. Does not verify signatures (route does).
 */
import { z } from 'zod';

export type SuppressionReason = 'bounce' | 'complaint' | 'manual';

export type SuppressionIntent = {
  email: string;
  reason: SuppressionReason;
  providerEmailId: string | null;
  eventType: string;
};

const baseEmailDataSchema = z.object({
  email_id: z.string().optional(),
  to: z.array(z.string().email()).min(1),
});

const bouncedSchema = z.object({
  type: z.literal('email.bounced'),
  data: baseEmailDataSchema,
});

const complainedSchema = z.object({
  type: z.literal('email.complained'),
  data: baseEmailDataSchema,
});

const suppressionAddedSchema = z.object({
  type: z.literal('suppression.added'),
  data: z.object({
    email: z.string().email(),
    origin: z.enum(['bounce', 'complaint', 'manual']),
  }),
});

const ignoredTypeSchema = z.object({
  type: z.string(),
});

/**
 * Map a verified Resend webhook payload to zero or more suppression rows.
 * Unknown / non-suppression events → empty list (ack with 200).
 */
export function suppressionIntentsFromResendEvent(
  payload: unknown,
): SuppressionIntent[] {
  const bounced = bouncedSchema.safeParse(payload);
  if (bounced.success) {
    return bounced.data.data.to.map((email) => ({
      email,
      reason: 'bounce' as const,
      providerEmailId: bounced.data.data.email_id ?? null,
      eventType: bounced.data.type,
    }));
  }

  const complained = complainedSchema.safeParse(payload);
  if (complained.success) {
    return complained.data.data.to.map((email) => ({
      email,
      reason: 'complaint' as const,
      providerEmailId: complained.data.data.email_id ?? null,
      eventType: complained.data.type,
    }));
  }

  const suppression = suppressionAddedSchema.safeParse(payload);
  if (suppression.success) {
    return [
      {
        email: suppression.data.data.email,
        reason: suppression.data.data.origin,
        providerEmailId: null,
        eventType: suppression.data.type,
      },
    ];
  }

  // Valid JSON with a type we ignore — not an error.
  ignoredTypeSchema.safeParse(payload);
  return [];
}
