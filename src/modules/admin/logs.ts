/**
 * Admin email ledger + audit log readers.
 * Domain module: no Next.js imports. No PII in audit metadata; emails masked in UI.
 */
import { desc } from 'drizzle-orm';

import { auditEvents, outboundEmails } from '@/src/db/schema';

import type { AdminDb } from './overview';

export async function listAdminEmailLog(
  db: AdminDb,
  limit = 50,
): Promise<
  Array<{
    id: string;
    emailType: string;
    status: string;
    recipientHash: string;
    briefId: string | null;
    creatorId: string | null;
    providerErrorCode: string | null;
    createdAt: Date;
    sentAt: Date | null;
  }>
> {
  return db
    .select({
      id: outboundEmails.id,
      emailType: outboundEmails.emailType,
      status: outboundEmails.status,
      recipientHash: outboundEmails.recipientHash,
      briefId: outboundEmails.briefId,
      creatorId: outboundEmails.creatorId,
      providerErrorCode: outboundEmails.providerErrorCode,
      createdAt: outboundEmails.createdAt,
      sentAt: outboundEmails.sentAt,
    })
    .from(outboundEmails)
    .orderBy(desc(outboundEmails.createdAt))
    .limit(Math.min(limit, 200));
}

export async function listAdminAuditLog(
  db: AdminDb,
  limit = 50,
): Promise<
  Array<{
    id: string;
    entityType: string;
    entityId: string;
    action: string;
    actorType: string;
    actorUserId: string | null;
    metadata: unknown;
    createdAt: Date;
  }>
> {
  return db
    .select({
      id: auditEvents.id,
      entityType: auditEvents.entityType,
      entityId: auditEvents.entityId,
      action: auditEvents.action,
      actorType: auditEvents.actorType,
      actorUserId: auditEvents.actorUserId,
      metadata: auditEvents.metadata,
      createdAt: auditEvents.createdAt,
    })
    .from(auditEvents)
    .orderBy(desc(auditEvents.createdAt))
    .limit(Math.min(limit, 200));
}
