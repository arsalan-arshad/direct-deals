/**
 * Platform-admin demo operations: rotate token, record consent.
 * Domain module: no Next.js imports. Auth is checked by the route layer.
 */
import { eq } from 'drizzle-orm';
import { z } from 'zod';

import { auditEvents, creators } from '@/src/db/schema';
import type { CreatorsDb } from '@/src/modules/creators/load-page-source';

import { generateDemoToken, hashDemoToken } from './tokens';

export const recordConsentInputSchema = z.object({
  status: z.enum(['not_requested', 'requested', 'granted', 'declined']),
  /** How consent was given (no private message contents). Required for granted/declined. */
  note: z.string().trim().max(2000).optional().default(''),
});

export type RecordConsentInput = z.infer<typeof recordConsentInputSchema>;

export type DemoAdminActor = {
  /** Product user id when known; null for ADMIN_TOKEN-only calls before Auth.js. */
  userId: string | null;
};

export type RotateDemoTokenResult =
  | { ok: true; creatorId: string; handle: string; rawToken: string }
  | { ok: false; code: 'not_found' | 'not_demo' };

export type RecordConsentResult =
  | {
      ok: true;
      creatorId: string;
      handle: string;
      consentStatus: RecordConsentInput['status'];
    }
  | { ok: false; code: 'not_found' | 'validation_error'; message: string };

/**
 * Issue a new demo token; old link stops working.
 * Only valid for `demo_private` creators.
 */
export async function rotateDemoToken(
  db: CreatorsDb,
  creatorId: string,
  actor: DemoAdminActor,
): Promise<RotateDemoTokenResult> {
  const rows = await db
    .select({
      id: creators.id,
      handle: creators.handle,
      visibility: creators.visibility,
    })
    .from(creators)
    .where(eq(creators.id, creatorId))
    .limit(1);

  const creator = rows[0];
  if (!creator) return { ok: false, code: 'not_found' };
  if (creator.visibility !== 'demo_private') return { ok: false, code: 'not_demo' };

  const rawToken = generateDemoToken();
  const demoTokenHash = hashDemoToken(rawToken);

  await db
    .update(creators)
    .set({ demoTokenHash, updatedAt: new Date() })
    .where(eq(creators.id, creator.id));

  await db.insert(auditEvents).values({
    entityType: 'creator',
    entityId: creator.id,
    action: 'creator.demo_token_rotated',
    actorType: 'user',
    actorUserId: actor.userId,
    metadata: { handle: creator.handle },
  });

  return { ok: true, creatorId: creator.id, handle: creator.handle, rawToken };
}

/**
 * Record consent status + note for a creator (demo → eventual live).
 * Going live still requires a separate visibility change (platform admin + granted).
 */
export async function recordCreatorConsent(
  db: CreatorsDb,
  creatorId: string,
  input: RecordConsentInput,
  actor: DemoAdminActor,
): Promise<RecordConsentResult> {
  const parsed = recordConsentInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      code: 'validation_error',
      message: parsed.error.issues.map((i) => i.message).join('; '),
    };
  }

  const { status, note } = parsed.data;
  if ((status === 'granted' || status === 'declined') && note.trim().length === 0) {
    return {
      ok: false,
      code: 'validation_error',
      message: 'A short note is required when recording granted or declined consent.',
    };
  }

  const rows = await db
    .select({
      id: creators.id,
      handle: creators.handle,
    })
    .from(creators)
    .where(eq(creators.id, creatorId))
    .limit(1);

  const creator = rows[0];
  if (!creator) {
    return { ok: false, code: 'not_found', message: 'Creator not found.' };
  }

  const now = new Date();
  await db
    .update(creators)
    .set({
      consentStatus: status,
      consentRecordedAt: now,
      consentRecordedBy: actor.userId,
      consentNote: note.trim() || null,
      updatedAt: now,
    })
    .where(eq(creators.id, creator.id));

  await db.insert(auditEvents).values({
    entityType: 'creator',
    entityId: creator.id,
    action: 'creator.consent_recorded',
    actorType: 'user',
    actorUserId: actor.userId,
    metadata: {
      handle: creator.handle,
      consentStatus: status,
      hasNote: note.trim().length > 0,
    },
  });

  return {
    ok: true,
    creatorId: creator.id,
    handle: creator.handle,
    consentStatus: status,
  };
}
