/**
 * Outbound email ledger, suppressions, rate limits, audit events.
 * Matches docs/DATA_MODEL.md §3.13–3.16.
 */
import { sql } from 'drizzle-orm';
import {
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

import { briefs } from './briefs';
import { creators, users } from './users-agencies-creators';
import { actorTypeEnum, emailStatusEnum } from './enums';

/** Idempotent outbound email ledger. Claim a slot before sending. */
export const outboundEmails = pgTable(
  'outbound_emails',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    briefId: uuid('brief_id').references(() => briefs.id, { onDelete: 'cascade' }),
    creatorId: uuid('creator_id').references(() => creators.id, { onDelete: 'cascade' }),
    emailType: text('email_type').notNull(),
    recipientHash: text('recipient_hash').notNull(),
    status: emailStatusEnum('status').notNull().default('queued'),
    providerMessageId: text('provider_message_id'),
    /** Machine code from mailer (e.g. resend_http_422_validation_error). Never a recipient address. */
    providerErrorCode: text('provider_error_code'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    sentAt: timestamp('sent_at', { withTimezone: true }),
  },
  (t) => [
    uniqueIndex('outbound_emails_brief_type_recipient_uq')
      .on(t.briefId, t.emailType, t.recipientHash)
      .where(sql`${t.briefId} IS NOT NULL`),
  ],
);

export const emailSuppressions = pgTable('email_suppressions', {
  emailHash: text('email_hash').primaryKey(),
  reason: text('reason').notNull(), // bounce | complaint | manual
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

/** Durable fixed-window rate limit counters (shared across instances). */
export const rateLimitBuckets = pgTable('rate_limit_buckets', {
  bucketKey: text('bucket_key').primaryKey(),
  windowStart: timestamp('window_start', { withTimezone: true }).notNull(),
  count: integer('count').notNull().default(0),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const auditEvents = pgTable(
  'audit_events',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    entityType: text('entity_type').notNull(),
    entityId: uuid('entity_id').notNull(),
    action: text('action').notNull(),
    actorType: actorTypeEnum('actor_type').notNull(),
    actorUserId: uuid('actor_user_id').references(() => users.id, { onDelete: 'set null' }),
    /** IDs and enums only. No PII, no message text. */
    metadata: jsonb('metadata'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('audit_events_entity_idx').on(t.entityType, t.entityId)],
);
