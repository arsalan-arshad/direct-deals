/**
 * DRAFT: briefs, screening runs, clarifications.
 * Matches docs/DATA_MODEL.md §3.10–3.12.
 */
import {
  bigint,
  boolean,
  char,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

import { creators, users } from './users-agencies-creators';
import { packages } from './creator-content';
import {
  briefStatusEnum,
  screeningRecommendationEnum,
  screeningStateEnum,
} from './enums';

export const briefs = pgTable(
  'briefs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    creatorId: uuid('creator_id')
      .notNull()
      .references(() => creators.id, { onDelete: 'cascade' }),
    /** NULL = "Not sure". */
    packageId: uuid('package_id').references(() => packages.id, { onDelete: 'set null' }),

    brandName: text('brand_name').notNull(),
    brandWebsiteUrl: text('brand_website_url').notNull(),
    contactName: text('contact_name').notNull(), // PII
    contactEmail: text('contact_email').notNull(), // PII
    contactEmailDomain: text('contact_email_domain').notNull(),

    campaignStart: date('campaign_start'),
    campaignEnd: date('campaign_end'),
    campaignFlexible: boolean('campaign_flexible').notNull().default(false),

    budgetRange: text('budget_range').notNull(),
    budgetRangeMinMinor: bigint('budget_range_min_minor', { mode: 'number' }),
    budgetRangeMaxMinor: bigint('budget_range_max_minor', { mode: 'number' }),
    budgetCurrency: char('budget_currency', { length: 3 }),

    productUrl: text('product_url'),
    message: text('message'),
    consentShareContact: boolean('consent_share_contact').notNull().default(false),

    status: briefStatusEnum('status').notNull().default('new'),
    screeningState: screeningStateEnum('screening_state').notNull().default('pending'),
    latestScore: integer('latest_score'),
    latestSummary: text('latest_summary'),

    /** SHA-256 hex of brand status-page token. */
    statusTokenHash: text('status_token_hash').notNull().unique(),

    decidedByUserId: uuid('decided_by_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    decidedByRole: text('decided_by_role'), // 'creator' | 'agency' | 'admin'
    decidedAt: timestamp('decided_at', { withTimezone: true }),
    declineReasonCategory: text('decline_reason_category'),
    internalNote: text('internal_note'),

    submitterIpHash: text('submitter_ip_hash'),

    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index('briefs_creator_status_idx').on(t.creatorId, t.status),
    index('briefs_created_at_idx').on(t.createdAt),
  ],
);

export const screeningRuns = pgTable(
  'screening_runs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    briefId: uuid('brief_id')
      .notNull()
      .references(() => briefs.id, { onDelete: 'cascade' }),
    runNumber: integer('run_number').notNull().default(1),
    promptVersion: text('prompt_version').notNull(),
    provider: text('provider').notNull().default('none'), // gemini | groq | none
    model: text('model'),
    deterministicChecks: jsonb('deterministic_checks'),
    result: jsonb('result'),
    score: integer('score'),
    recommendation: screeningRecommendationEnum('recommendation'),
    summary: text('summary'),
    schemaValid: boolean('schema_valid').notNull().default(false),
    latencyMs: integer('latency_ms'),
    error: text('error'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('screening_runs_brief_run_uq').on(t.briefId, t.runNumber)],
);

export const briefClarifications = pgTable(
  'brief_clarifications',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    briefId: uuid('brief_id')
      .notNull()
      .references(() => briefs.id, { onDelete: 'cascade' }),
    position: smallint('position').notNull(), // 1 or 2
    question: text('question').notNull(),
    answer: text('answer'),
    /** SHA-256 hex of the answer-link token (shared by both questions of a brief). */
    tokenHash: text('token_hash').notNull(),
    sentAt: timestamp('sent_at', { withTimezone: true }),
    answeredAt: timestamp('answered_at', { withTimezone: true }),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
  },
  (t) => [
    uniqueIndex('brief_clarifications_brief_position_uq').on(t.briefId, t.position),
    index('brief_clarifications_token_idx').on(t.tokenHash),
  ],
);
