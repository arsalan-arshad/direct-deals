/**
 * Admin creator page moderation (approve / reject / suspend / visibility / verify).
 * Domain module: no Next.js imports.
 */
import { and, desc, eq, ilike, or } from 'drizzle-orm';
import { z } from 'zod';

import { auditEvents, creators, users } from '@/src/db/schema';
import type { Mailer } from '@/src/modules/email/types';

import type { AdminDb } from './overview';

export const adminPageVisibilitySchema = z.enum([
  'draft',
  'pending_review',
  'demo_private',
  'live',
  'unlisted',
]);

export const adminPageActionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('approve'),
    markOwnershipVerified: z.boolean().optional().default(true),
  }),
  z.object({
    action: z.literal('reject'),
    reason: z.string().trim().min(1).max(2000),
  }),
  z.object({ action: z.literal('suspend') }),
  z.object({ action: z.literal('unpublish') }),
  z.object({
    action: z.literal('set_visibility'),
    visibility: adminPageVisibilitySchema,
    briefsEnabled: z.boolean().optional(),
  }),
  z.object({
    action: z.literal('verify_ownership'),
    verified: z.boolean(),
  }),
]);

export type AdminPageAction = z.infer<typeof adminPageActionSchema>;

export type AdminPageListItem = {
  id: string;
  handle: string;
  displayName: string;
  visibility: string;
  briefsEnabled: boolean;
  ownershipVerificationCode: string | null;
  ownershipVerifiedAt: Date | null;
  ownerEmail: string | null;
  createdAt: Date;
};

export async function listAdminPages(
  db: AdminDb,
  query: {
    q?: string;
    visibility?: string;
    limit?: number;
  },
): Promise<AdminPageListItem[]> {
  const limit = Math.min(query.limit ?? 50, 200);
  const filters = [];
  if (query.visibility) {
    filters.push(eq(creators.visibility, query.visibility as never));
  }
  if (query.q?.trim()) {
    const term = `%${query.q.trim().toLowerCase()}%`;
    filters.push(
      or(
        ilike(creators.handle, term),
        ilike(creators.displayName, term),
      )!,
    );
  }

  const rows = await db
    .select({
      id: creators.id,
      handle: creators.handle,
      displayName: creators.displayName,
      visibility: creators.visibility,
      briefsEnabled: creators.briefsEnabled,
      ownershipVerificationCode: creators.ownershipVerificationCode,
      ownershipVerifiedAt: creators.ownershipVerifiedAt,
      ownerEmail: users.email,
      createdAt: creators.createdAt,
    })
    .from(creators)
    .leftJoin(users, eq(creators.ownerUserId, users.id))
    .where(filters.length ? and(...filters) : undefined)
    .orderBy(desc(creators.createdAt))
    .limit(limit);

  return rows;
}

export type ModeratePageResult =
  | { ok: true; visibility: string }
  | { ok: false; code: 'not_found' | 'validation_error'; message: string };

export async function moderateCreatorPage(input: {
  db: AdminDb;
  creatorId: string;
  actorUserId: string | null;
  action: AdminPageAction;
  mailer?: Mailer;
  appOrigin?: string;
  /** Required to claim outbound_emails (pepper hash). Empty → skip email. */
  pepper?: string;
}): Promise<ModeratePageResult> {
  const { db, creatorId, actorUserId, action } = input;

  const rows = await db
    .select({
      id: creators.id,
      handle: creators.handle,
      displayName: creators.displayName,
      visibility: creators.visibility,
      ownerUserId: creators.ownerUserId,
      briefsEnabled: creators.briefsEnabled,
    })
    .from(creators)
    .where(eq(creators.id, creatorId))
    .limit(1);

  const page = rows[0];
  if (!page) return { ok: false, code: 'not_found', message: 'Page not found.' };

  const now = new Date();
  let nextVisibility = page.visibility;
  let nextBriefs = page.briefsEnabled;
  const patch: Record<string, unknown> = { updatedAt: now };

  switch (action.action) {
    case 'approve':
      nextVisibility = 'live';
      patch.visibility = 'live';
      patch.reviewRejectionReason = null;
      if (action.markOwnershipVerified) {
        patch.ownershipVerifiedAt = now;
        patch.ownershipVerifiedBy = actorUserId;
      }
      break;
    case 'reject':
      nextVisibility = 'draft';
      patch.visibility = 'draft';
      patch.reviewRejectionReason = action.reason;
      break;
    case 'suspend':
      nextVisibility = 'draft';
      nextBriefs = false;
      patch.visibility = 'draft';
      patch.briefsEnabled = false;
      break;
    case 'unpublish':
      nextVisibility = 'unlisted';
      patch.visibility = 'unlisted';
      break;
    case 'set_visibility':
      nextVisibility = action.visibility;
      patch.visibility = action.visibility;
      if (action.briefsEnabled !== undefined) {
        nextBriefs = action.briefsEnabled;
        patch.briefsEnabled = action.briefsEnabled;
      }
      if (action.visibility === 'demo_private') {
        nextBriefs = false;
        patch.briefsEnabled = false;
      }
      break;
    case 'verify_ownership':
      if (action.verified) {
        patch.ownershipVerifiedAt = now;
        patch.ownershipVerifiedBy = actorUserId;
      } else {
        patch.ownershipVerifiedAt = null;
        patch.ownershipVerifiedBy = null;
      }
      break;
    default:
      return { ok: false, code: 'validation_error', message: 'Unknown action.' };
  }

  await db.update(creators).set(patch).where(eq(creators.id, creatorId));

  await db.insert(auditEvents).values({
    entityType: 'creator',
    entityId: creatorId,
    action: `admin_${action.action}`,
    actorType: actorUserId ? 'user' : 'system',
    actorUserId: actorUserId,
    metadata: {
      visibility: nextVisibility,
      briefsEnabled: nextBriefs,
      ...(action.action === 'reject' ? { hasReason: true } : {}),
    },
  });

  const pepper = input.pepper ?? '';
  const origin = input.appOrigin ?? 'https://deals.arsalandev.studio';

  if (pepper) {
    const {
      clearPageApprovedLedgerForCreator,
      clearPageRejectedLedgerForCreator,
    } = await import('@/src/modules/email/send-page-moderation-email');
    // Suspend clears prior approve ledger so a later re-approve can email again.
    if (action.action === 'suspend') {
      await clearPageApprovedLedgerForCreator(db, creatorId);
    }
    // Approve clears prior reject ledger so a later reject can email again.
    if (action.action === 'approve') {
      await clearPageRejectedLedgerForCreator(db, creatorId);
    }
  }

  if (
    action.action === 'reject' &&
    page.ownerUserId &&
    input.mailer &&
    pepper
  ) {
    const owner = await db
      .select({ email: users.email })
      .from(users)
      .where(eq(users.id, page.ownerUserId))
      .limit(1);
    const email = owner[0]?.email;
    if (email) {
      const { sendPageRejectedEmail } = await import(
        '@/src/modules/email/send-page-moderation-email'
      );
      await sendPageRejectedEmail({
        db,
        mailer: input.mailer,
        pepper,
        creatorId,
        recipientEmail: email,
        displayName: page.displayName,
        handle: page.handle,
        reason: action.reason,
        appOrigin: origin,
      });
    }
  }

  if (
    action.action === 'approve' &&
    page.ownerUserId &&
    input.mailer &&
    pepper
  ) {
    const owner = await db
      .select({ email: users.email })
      .from(users)
      .where(eq(users.id, page.ownerUserId))
      .limit(1);
    const email = owner[0]?.email;
    if (email) {
      const { sendPageApprovedEmail } = await import(
        '@/src/modules/email/send-page-moderation-email'
      );
      await sendPageApprovedEmail({
        db,
        mailer: input.mailer,
        pepper,
        creatorId,
        recipientEmail: email,
        displayName: page.displayName,
        handle: page.handle,
        pageUrl: `${origin.replace(/\/$/, '')}/@${page.handle}`,
      });
    }
  }

  return { ok: true, visibility: String(patch.visibility ?? page.visibility) };
}
