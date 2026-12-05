/**
 * Admin demo page create / disable.
 * Domain module: no Next.js imports.
 */
import { eq } from 'drizzle-orm';
import { z } from 'zod';

import { auditEvents, creators } from '@/src/db/schema';
import { validateHandle } from '@/src/modules/creators/handles';
import { generateDemoToken, hashDemoToken } from '@/src/modules/demo/tokens';

import type { AdminDb } from './overview';

export const createDemoPageSchema = z.object({
  handle: z.string().trim().min(2).max(30),
  displayName: z.string().trim().min(1).max(120),
  demoLabel: z.string().trim().max(120).optional().default('Unofficial mockup'),
});

export type CreateDemoPageInput = z.infer<typeof createDemoPageSchema>;

export type CreateDemoPageResult =
  | {
      ok: true;
      creatorId: string;
      handle: string;
      rawToken: string;
    }
  | { ok: false; code: 'handle_taken' | 'handle_invalid'; message: string };

export async function createDemoPage(input: {
  db: AdminDb;
  actorUserId: string | null;
  data: CreateDemoPageInput;
}): Promise<CreateDemoPageResult> {
  const handleResult = validateHandle(input.data.handle);
  if (!handleResult.ok) {
    return {
      ok: false,
      code: 'handle_invalid',
      message: `Handle is ${handleResult.error.replace(/_/g, ' ')}.`,
    };
  }

  const taken = await input.db
    .select({ id: creators.id })
    .from(creators)
    .where(eq(creators.handle, handleResult.handle))
    .limit(1);
  if (taken[0]) {
    return { ok: false, code: 'handle_taken', message: 'Handle already taken.' };
  }

  const rawToken = generateDemoToken();
  const [created] = await input.db
    .insert(creators)
    .values({
      handle: handleResult.handle,
      displayName: input.data.displayName,
      visibility: 'demo_private',
      briefsEnabled: false,
      demoTokenHash: hashDemoToken(rawToken),
      demoLabel: input.data.demoLabel ?? 'Unofficial mockup',
      consentStatus: 'not_requested',
    })
    .returning({ id: creators.id });

  if (!created) {
    return { ok: false, code: 'handle_invalid', message: 'Could not create demo.' };
  }

  await input.db.insert(auditEvents).values({
    entityType: 'creator',
    entityId: created.id,
    action: 'admin_demo_created',
    actorType: input.actorUserId ? 'user' : 'system',
    actorUserId: input.actorUserId,
    metadata: { handle: handleResult.handle },
  });

  return {
    ok: true,
    creatorId: created.id,
    handle: handleResult.handle,
    rawToken,
  };
}

export async function disableDemoPage(input: {
  db: AdminDb;
  creatorId: string;
  actorUserId: string | null;
}): Promise<{ ok: true } | { ok: false; code: 'not_found' | 'not_demo' }> {
  const rows = await input.db
    .select({ id: creators.id, visibility: creators.visibility })
    .from(creators)
    .where(eq(creators.id, input.creatorId))
    .limit(1);
  const row = rows[0];
  if (!row) return { ok: false, code: 'not_found' };
  if (row.visibility !== 'demo_private') return { ok: false, code: 'not_demo' };

  await input.db
    .update(creators)
    .set({
      visibility: 'draft',
      briefsEnabled: false,
      demoTokenHash: null,
      updatedAt: new Date(),
    })
    .where(eq(creators.id, input.creatorId));

  await input.db.insert(auditEvents).values({
    entityType: 'creator',
    entityId: input.creatorId,
    action: 'admin_demo_disabled',
    actorType: input.actorUserId ? 'user' : 'system',
    actorUserId: input.actorUserId,
    metadata: {},
  });

  return { ok: true };
}
