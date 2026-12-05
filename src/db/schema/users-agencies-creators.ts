/**
 * DRAFT: product users, agencies, creators and roster links.
 * Matches docs/DATA_MODEL.md §3.1–3.5.
 */
import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

import { authUsers } from './auth';
import {
  agencyLinkStatusEnum,
  agencyMemberRoleEnum,
  approvalModeEnum,
  consentStatusEnum,
  pageVisibilityEnum,
} from './enums';

const timestamps = {
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
};

export const users = pgTable('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  authUserId: text('auth_user_id')
    .unique()
    .references(() => authUsers.id, { onDelete: 'set null' }),
  /** Store lower-cased. Consider citext via custom migration if preferred. */
  email: text('email').notNull().unique(),
  name: text('name'),
  isPlatformAdmin: boolean('is_platform_admin').notNull().default(false),
  ...timestamps,
});

export const agencies = pgTable('agencies', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  websiteUrl: text('website_url'),
  logoUrl: text('logo_url'),
  ...timestamps,
});

export const agencyMembers = pgTable(
  'agency_members',
  {
    agencyId: uuid('agency_id')
      .notNull()
      .references(() => agencies.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    role: agencyMemberRoleEnum('role').notNull().default('member'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [primaryKey({ columns: [t.agencyId, t.userId] })],
);

export const creators = pgTable(
  'creators',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    /** Lowercase, ^[a-z0-9._]{2,30}$. Check reserved handles in app code. */
    handle: text('handle').notNull().unique(),
    displayName: text('display_name').notNull(),
    ownerUserId: uuid('owner_user_id').references(() => users.id, { onDelete: 'set null' }),
    photoUrl: text('photo_url'),
    bio: text('bio'),
    bookMeFor: text('book_me_for').array().notNull().default(sql`'{}'::text[]`),
    locationLabel: text('location_label'),

    visibility: pageVisibilityEnum('visibility').notNull().default('draft'),
    briefsEnabled: boolean('briefs_enabled').notNull().default(true),

    consentStatus: consentStatusEnum('consent_status').notNull().default('not_requested'),
    consentRecordedAt: timestamp('consent_recorded_at', { withTimezone: true }),
    consentRecordedBy: uuid('consent_recorded_by').references(() => users.id, {
      onDelete: 'set null',
    }),
    consentNote: text('consent_note'),

    /** SHA-256 hex of the demo link token. */
    demoTokenHash: text('demo_token_hash'),
    demoLabel: text('demo_label').notNull().default('Unofficial mockup'),
    ...timestamps,
  },
  (t) => [
    check(
      'demo_pages_no_briefs',
      sql`${t.visibility} <> 'demo_private' OR ${t.briefsEnabled} = false`,
    ),
    index('creators_visibility_idx').on(t.visibility),
  ],
);

export const agencyCreators = pgTable(
  'agency_creators',
  {
    agencyId: uuid('agency_id')
      .notNull()
      .references(() => agencies.id, { onDelete: 'cascade' }),
    creatorId: uuid('creator_id')
      .notNull()
      .references(() => creators.id, { onDelete: 'cascade' }),
    status: agencyLinkStatusEnum('status').notNull().default('invited'),
    approvalMode: approvalModeEnum('approval_mode').notNull().default('either'),
    agencyCanEdit: boolean('agency_can_edit').notNull().default(true),
    showManagedByBadge: boolean('show_managed_by_badge').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    endedAt: timestamp('ended_at', { withTimezone: true }),
  },
  (t) => [
    primaryKey({ columns: [t.agencyId, t.creatorId] }),
    uniqueIndex('agency_creators_one_active_per_creator')
      .on(t.creatorId)
      .where(sql`${t.status} = 'active'`),
  ],
);
