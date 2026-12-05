/**
 * Direct Deals enums (Drizzle ORM).
 * Matches docs/DATA_MODEL.md §2.
 */
import { pgEnum } from 'drizzle-orm/pg-core';

export const agencyMemberRoleEnum = pgEnum('agency_member_role', ['admin', 'member']);

export const agencyLinkStatusEnum = pgEnum('agency_link_status', ['invited', 'active', 'ended']);

export const approvalModeEnum = pgEnum('approval_mode', ['creator', 'agency', 'either']);

export const pageVisibilityEnum = pgEnum('page_visibility', [
  'draft',
  'pending_review',
  'demo_private',
  'live',
  'unlisted',
]);

/** How a creator claims ownership of social profiles (admin verifies manually). */
export const ownershipVerificationMethodEnum = pgEnum('ownership_verification_method', [
  'bio_code',
  'profile_link',
]);

export const consentStatusEnum = pgEnum('consent_status', [
  'not_requested',
  'requested',
  'granted',
  'declined',
]);

export const platformEnum = pgEnum('platform', [
  'instagram',
  'tiktok',
  'youtube',
  'facebook',
  'x',
  'other',
]);

export const packageDisplayModeEnum = pgEnum('package_display_mode', [
  'starting_from',
  'request_quote',
]);

/** User-facing dashboard status. */
export const briefStatusEnum = pgEnum('brief_status', ['new', 'accepted', 'declined']);

/** Internal screening progress. */
export const screeningStateEnum = pgEnum('screening_state', [
  'pending',
  'running',
  'awaiting_brand_answers',
  'screened',
  'needs_review',
]);

export const screeningRecommendationEnum = pgEnum('screening_recommendation', [
  'strong',
  'possible',
  'weak',
  'spam_suspected',
  'needs_review',
]);

export const emailStatusEnum = pgEnum('email_status', ['queued', 'sent', 'failed', 'suppressed']);

export const actorTypeEnum = pgEnum('actor_type', ['user', 'brand', 'system', 'gatekeeper']);
