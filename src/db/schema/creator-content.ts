/**
 * DRAFT: creator page content: stats, past brands, packages, no-go categories.
 * Matches docs/DATA_MODEL.md §3.6–3.9.
 */
import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  char,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

import { creators } from './users-agencies-creators';
import { packageDisplayModeEnum, platformEnum } from './enums';

export const creatorStats = pgTable(
  'creator_stats',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    creatorId: uuid('creator_id')
      .notNull()
      .references(() => creators.id, { onDelete: 'cascade' }),
    platform: platformEnum('platform').notNull(),
    profileUrl: text('profile_url'),
    /** NULL = unknown / unconfirmed → display "Not visible". */
    followerCount: bigint('follower_count', { mode: 'number' }),
    isVisible: boolean('is_visible').notNull().default(true),
    /** Internal note on where the number came from. */
    sourceNote: text('source_note'),
    statUpdatedAt: timestamp('stat_updated_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('creator_stats_creator_platform_uq').on(t.creatorId, t.platform)],
);

export const pastBrands = pgTable('past_brands', {
  id: uuid('id').defaultRandom().primaryKey(),
  creatorId: uuid('creator_id')
    .notNull()
    .references(() => creators.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  logoUrl: text('logo_url'),
  linkUrl: text('link_url'),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const packages = pgTable('packages', {
  id: uuid('id').defaultRandom().primaryKey(),
  creatorId: uuid('creator_id')
    .notNull()
    .references(() => creators.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  description: text('description'),
  displayMode: packageDisplayModeEnum('display_mode').notNull().default('request_quote'),
  /** Free-text display value shown when displayMode = 'starting_from'. */
  startingFromLabel: text('starting_from_label'),
  /** INTERNAL: used only by Gatekeeper budget-fit check. Never displayed publicly. */
  budgetFloorMinor: bigint('budget_floor_minor', { mode: 'number' }),
  budgetFloorCurrency: char('budget_floor_currency', { length: 3 }),
  isActive: boolean('is_active').notNull().default(true),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const noGoCategories = pgTable('no_go_categories', {
  id: uuid('id').defaultRandom().primaryKey(),
  slug: text('slug').notNull().unique(),
  label: text('label').notNull(),
  keywords: text('keywords').array().notNull().default(sql`'{}'::text[]`),
});

export const creatorNoGoCategories = pgTable(
  'creator_no_go_categories',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    creatorId: uuid('creator_id')
      .notNull()
      .references(() => creators.id, { onDelete: 'cascade' }),
    categoryId: uuid('category_id').references(() => noGoCategories.id, { onDelete: 'cascade' }),
    customLabel: text('custom_label'),
    isPublic: boolean('is_public').notNull().default(true),
  },
  (t) => [uniqueIndex('creator_no_go_uq').on(t.creatorId, t.categoryId, t.customLabel)],
);
