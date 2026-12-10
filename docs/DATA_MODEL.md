# Data model

PostgreSQL on Railway, accessed with **Drizzle ORM**. The Drizzle schema matching this document is in [`src/db/schema/`](../src/db/README.md); migrations live in `src/db/migrations/`. If they ever disagree, fix both in the same change.

Conventions:
- UUID primary keys (`gen_random_uuid()`), `timestamptz` in UTC, `snake_case` names.
- Public link tokens (clarify, status, demo) are stored **hashed** (SHA-256 hex). The raw token exists only in the emailed/shared URL.
- Soft delete is not used in the MVP; use explicit status columns.

## 1. ER diagram

```mermaid
erDiagram
    USERS ||--o{ AGENCY_MEMBERS : "is member via"
    AGENCIES ||--o{ AGENCY_MEMBERS : has
    USERS ||--o| CREATORS : "owns login for"
    AGENCIES ||--o{ AGENCY_CREATORS : manages
    CREATORS ||--o{ AGENCY_CREATORS : "managed by"
    CREATORS ||--o{ CREATOR_STATS : "platform stats"
    CREATORS ||--o{ PAST_BRANDS : shows
    CREATORS ||--o{ PACKAGES : offers
    CREATORS ||--o{ CREATOR_NO_GO_CATEGORIES : lists
    NO_GO_CATEGORIES ||--o{ CREATOR_NO_GO_CATEGORIES : "used by"
    CREATORS ||--o{ BRIEFS : receives
    PACKAGES ||--o{ BRIEFS : "requested in"
    BRIEFS ||--o{ SCREENING_RUNS : "screened by"
    BRIEFS ||--o{ BRIEF_CLARIFICATIONS : "questions"
    BRIEFS ||--o{ OUTBOUND_EMAILS : "emails"
    BRIEFS ||--o{ AUDIT_EVENTS : "history"
    USERS ||--o{ AUDIT_EVENTS : "actor"
    USERS ||--o{ CREATORS : "consent recorded by"

    USERS {
        uuid id PK
        text email UK
        text name
        boolean is_platform_admin
        timestamptz created_at
    }
    AGENCIES {
        uuid id PK
        text name
        text slug UK
        text website_url
        timestamptz created_at
    }
    AGENCY_MEMBERS {
        uuid agency_id FK
        uuid user_id FK
        agency_member_role role
    }
    CREATORS {
        uuid id PK
        text handle UK
        text display_name
        uuid owner_user_id FK
        page_visibility visibility
        boolean briefs_enabled
        consent_status consent_status
    }
    AGENCY_CREATORS {
        uuid agency_id FK
        uuid creator_id FK
        approval_mode approval_mode
        boolean agency_can_edit
        agency_link_status status
    }
    CREATOR_STATS {
        uuid id PK
        uuid creator_id FK
        platform platform
        bigint follower_count
        boolean is_visible
        timestamptz stat_updated_at
    }
    PACKAGES {
        uuid id PK
        uuid creator_id FK
        text title
        package_display_mode display_mode
        text starting_from_label
        bigint budget_floor_minor
    }
    BRIEFS {
        uuid id PK
        uuid creator_id FK
        uuid package_id FK
        text brand_name
        text brand_website_url
        text contact_email
        text budget_range
        brief_status status
        screening_state screening_state
        int latest_score
    }
    SCREENING_RUNS {
        uuid id PK
        uuid brief_id FK
        int run_number
        text prompt_version
        int score
        screening_recommendation recommendation
        text summary
        jsonb result
    }
    BRIEF_CLARIFICATIONS {
        uuid id PK
        uuid brief_id FK
        smallint position
        text question
        text answer
    }
    OUTBOUND_EMAILS {
        uuid id PK
        uuid brief_id FK
        text email_type
        text recipient_hash
        email_status status
    }
    AUDIT_EVENTS {
        uuid id PK
        text entity_type
        uuid entity_id
        text action
        uuid actor_user_id FK
    }
```

Auth.js adapter tables (`user`, `account`, `session`, `verificationToken`) are **separate** from the product `users` table, as in Gatekeeper. Product `users.auth_user_id` links to the Auth.js user (nullable until first sign-in for invited users).

## 2. Enums

| Enum | Values | Notes |
|---|---|---|
| `agency_member_role` | `admin`, `member` | Admin manages team and approval settings. |
| `agency_link_status` | `invited`, `active`, `ended` | Creator must accept invite for `active`. |
| `approval_mode` | `creator`, `agency`, `either` | Who gives the decision on briefs. Default `either`. |
| `page_visibility` | `draft`, `pending_review`, `demo_private`, `live`, `unlisted` | `pending_review` = self sign-up, not public until admin approves. `demo_private` = token-gated demo/mockup. `unlisted` = live but not linked/indexed. |
| `ownership_verification_method` | `bio_code`, `profile_link` | How the creator claims social ownership; admin verifies manually. |
| `consent_status` | `not_requested`, `requested`, `granted`, `declined` | Consent of the real person to publish a page about them. |
| `platform` | `instagram`, `tiktok`, `youtube`, `facebook`, `x`, `other` | |
| `package_display_mode` | `starting_from`, `request_quote` | Display toggle only. |
| `brief_status` | `new`, `accepted`, `declined` | User-facing dashboard status. |
| `screening_state` | `pending`, `running`, `awaiting_brand_answers`, `screened`, `needs_review` | Internal progress. |
| `screening_recommendation` | `strong`, `possible`, `weak`, `spam_suspected`, `needs_review` | Gatekeeper advice only. |
| `check_result` | `pass`, `warn`, `fail`, `unknown` | Per screening check. |
| `email_status` | `queued`, `sent`, `failed`, `suppressed` | |
| `actor_type` | `user`, `brand`, `system`, `gatekeeper` | For audit. |

## 3. Tables

### 3.1 `users` (product users: creators, agency members, platform admin)

| Column | Type | Rules |
|---|---|---|
| `id` | uuid PK | |
| `auth_user_id` | text FK → `user.id` | Nullable, unique. |
| `email` | citext / text | Unique, lower-cased. |
| `name` | text | |
| `is_platform_admin` | boolean | Default false. Synced from `PLATFORM_ADMIN_EMAILS` / `ADMIN_EMAILS` on sign-in. |
| `disabled_at` | timestamptz | Nullable. Set by admin to block the account. |
| `created_at`, `updated_at` | timestamptz | |

### 3.2 `agencies`

| Column | Type | Rules |
|---|---|---|
| `id` | uuid PK | |
| `name` | text | Required. |
| `slug` | text | Unique, lowercase. |
| `website_url` | text | Optional. |
| `logo_url` | text | Optional. |
| `created_at`, `updated_at` | timestamptz | |

### 3.3 `agency_members`

| Column | Type | Rules |
|---|---|---|
| `agency_id` | uuid FK → agencies | PK part |
| `user_id` | uuid FK → users | PK part |
| `role` | `agency_member_role` | Default `member`. |
| `created_at` | timestamptz | |

### 3.4 `creators`

| Column | Type | Rules |
|---|---|---|
| `id` | uuid PK | |
| `handle` | text | Unique, lowercase, `^[a-z0-9._]{2,30}$`. Reserved handles below. |
| `display_name` | text | Required. |
| `owner_user_id` | uuid FK → users | Nullable (demo pages and agency-created pages may have no creator login). |
| `photo_url` | text | Optional. For demos, see photo rule in [DEMO_PAGES.md](DEMO_PAGES.md). |
| `bio` | text | Max ~400 chars. |
| `niche` | text | Optional public niche label. |
| `book_me_for` | text[] | Tags, for example `{"Presenting","Reels","Events"}`. |
| `location_label` | text | Optional public location, for example "Australia". |
| `currency` | char(3) | ISO 4217 page currency for brief budget bands (default `AUD`). |
| `visibility` | `page_visibility` | Default `draft`. Self sign-up creates `pending_review` (404 to visitors until admin approves). |
| `briefs_enabled` | boolean | Default true for live pages; **must be false** when `visibility = demo_private`. DB check constraint. |
| `consent_status` | `consent_status` | Default `not_requested`. A page about a real person created by someone else stays `demo_private` until `granted`. |
| `consent_recorded_at` | timestamptz | |
| `consent_recorded_by` | uuid FK → users | Platform admin. |
| `consent_note` | text | How consent was given (for example "email reply from agency, date"). No private message contents. |
| `ownership_verification_code` | text | e.g. `DD-A1B2`; creator adds to IG/TikTok bio. |
| `ownership_verification_method` | `ownership_verification_method` | `bio_code` or `profile_link`. |
| `ownership_proof_url` | text | Optional profile URL when method is `profile_link`. |
| `ownership_verified_at` | timestamptz | Set when admin confirms ownership. |
| `ownership_verified_by` | uuid FK → users | Platform admin. |
| `review_rejection_reason` | text | Set when admin rejects a pending page (emailed to owner). |
| `demo_token_hash` | text | Nullable; SHA-256 of the demo link token. |
| `demo_label` | text | Default `'Unofficial mockup'`. |
| `created_at`, `updated_at` | timestamptz | |

**Reserved handles:** `admin`, `api`, `dashboard`, `demo`, `login`, `logout`, `verify`, `onboarding`, `settings`, `agency`, `agencies`, `brief`, `briefs`, `clarify`, `brief-status`, `privacy`, `terms`, `about`, `health`, `static`, `_next`, `favicon.ico`, `robots.txt`, `sitemap.xml`, `direct-deals`, `creatorops`, `nextpart`, `gatekeeper`.

Constraint:

```sql
ALTER TABLE creators ADD CONSTRAINT demo_pages_no_briefs
  CHECK (visibility <> 'demo_private' OR briefs_enabled = false);
```

### 3.5 `agency_creators` (roster / management link)

| Column | Type | Rules |
|---|---|---|
| `agency_id` | uuid FK | PK part |
| `creator_id` | uuid FK | PK part |
| `status` | `agency_link_status` | Default `invited`. |
| `approval_mode` | `approval_mode` | Default `either`. |
| `agency_can_edit` | boolean | Default true. |
| `show_managed_by_badge` | boolean | Default true. |
| `created_at`, `ended_at` | timestamptz | |

MVP allows one **active** agency per creator (partial unique index on `creator_id WHERE status = 'active'`).

### 3.6 `creator_stats`

| Column | Type | Rules |
|---|---|---|
| `id` | uuid PK | |
| `creator_id` | uuid FK | |
| `platform` | `platform` | Unique with `creator_id`. |
| `profile_url` | text | Optional public profile link. |
| `follower_count` | bigint | Nullable. |
| `is_visible` | boolean | If false or `follower_count` is null → display **"Not visible"**. |
| `source_note` | text | Where the number came from (for example "creator entered", "public profile checked 2 Dec 2026"). Internal. |
| `stat_updated_at` | timestamptz | Set when the number is entered/confirmed. Drives the 30-day reminder. |
| `created_at`, `updated_at` | timestamptz | |

### 3.7 `past_brands`

| Column | Type | Rules |
|---|---|---|
| `id` | uuid PK | |
| `creator_id` | uuid FK | |
| `name` | text | Required. Only brands the creator/agency chooses to show publicly. |
| `logo_url` | text | Optional. |
| `link_url` | text | Optional. |
| `sort_order` | int | |

### 3.8 `packages`

| Column | Type | Rules |
|---|---|---|
| `id` | uuid PK | |
| `creator_id` | uuid FK | |
| `title` | text | For example "1 Reel + 3 Stories". |
| `description` | text | |
| `display_mode` | `package_display_mode` | `starting_from` or `request_quote`. |
| `starting_from_label` | text | Free-text display value shown when `display_mode = starting_from` (for example entered by the creator). Nullable. |
| `budget_floor_minor` | bigint | **Internal.** Optional minimum budget (minor units) used only by Gatekeeper's budget-fit check. Never displayed publicly. |
| `budget_floor_currency` | char(3) | ISO 4217, for example `AUD`, `USD`. Internal. |
| `is_active` | boolean | Default true. |
| `sort_order` | int | |

### 3.9 `no_go_categories` and `creator_no_go_categories`

`no_go_categories` is a shared list so screening keywords are consistent.

| Column | Type | Rules |
|---|---|---|
| `id` | uuid PK | |
| `slug` | text | Unique, for example `alcohol`, `gambling`, `crypto`, `tobacco`, `adult`, `weapons`, `political`. |
| `label` | text | Display label. |
| `keywords` | text[] | Words Gatekeeper's deterministic check looks for in brand name, website, product link, message. |

`creator_no_go_categories`:

| Column | Type | Rules |
|---|---|---|
| `creator_id` | uuid FK | PK part |
| `category_id` | uuid FK | Nullable if custom |
| `custom_label` | text | For creator-defined entries |
| `is_public` | boolean | Default true. Public entries are shown on the page. |

### 3.10 `briefs`

| Column | Type | Rules |
|---|---|---|
| `id` | uuid PK | |
| `creator_id` | uuid FK | Required. |
| `package_id` | uuid FK → packages | Nullable = "Not sure". |
| `brand_name` | text | Required. |
| `brand_website_url` | text | Required, normalised (lowercase host, no tracking params). |
| `contact_name` | text | PII. |
| `contact_email` | text | PII. Lower-cased. |
| `contact_email_domain` | text | Derived. |
| `campaign_start`, `campaign_end` | date | Nullable. |
| `campaign_flexible` | boolean | Default false. |
| `budget_range` | text | Label chosen from configured ranges, or `prefer_not_to_say`. |
| `budget_range_min_minor`, `budget_range_max_minor` | bigint | Parsed bounds if the label is a numeric band. Nullable. |
| `budget_currency` | char(3) | |
| `product_url` | text | Optional. |
| `message` | text | Optional, max ~2000 chars. |
| `consent_share_contact` | boolean | Required true on submit. |
| `status` | `brief_status` | Default `new`. |
| `screening_state` | `screening_state` | Default `pending`. |
| `latest_score` | int | 0–100, nullable. Copy of latest valid run. |
| `latest_summary` | text | One-line summary from latest valid run. |
| `status_token_hash` | text | Brand status page token. |
| `decided_by_user_id` | uuid FK → users | |
| `decided_by_role` | text | `creator` or `agency`. |
| `decided_at` | timestamptz | |
| `decline_reason_category` | text | Optional internal category. |
| `internal_note` | text | Creator/agency only. |
| `submitter_ip_hash` | text | Hashed IP for rate limiting/abuse, never raw. |
| `created_at`, `updated_at` | timestamptz | |

### 3.11 `screening_runs`

One row per Gatekeeper run (initial, and one re-screen after clarifications).

| Column | Type | Rules |
|---|---|---|
| `id` | uuid PK | |
| `brief_id` | uuid FK | |
| `run_number` | int | 1 or 2. |
| `prompt_version` | text | For example `dd-screen-2026-12-08-v2`. |
| `provider` | text | `gemini`, `groq`, `none` (deterministic only). |
| `model` | text | |
| `deterministic_checks` | jsonb | Output of pre-checks. |
| `result` | jsonb | Validated LLM output (see [GATEKEEPER_SCREENING.md](GATEKEEPER_SCREENING.md) §7). |
| `score` | int | Final score after post-checks. |
| `recommendation` | `screening_recommendation` | |
| `summary` | text | One line, max ~140 chars. |
| `schema_valid` | boolean | |
| `latency_ms` | int | |
| `error` | text | Sanitised error code, no PII. |
| `created_at` | timestamptz | |

### 3.12 `brief_clarifications`

| Column | Type | Rules |
|---|---|---|
| `id` | uuid PK | |
| `brief_id` | uuid FK | |
| `position` | smallint | 1 or 2. |
| `question` | text | Written by Gatekeeper, brand-safe. |
| `answer` | text | Brand's answer, untrusted. |
| `token_hash` | text | Answer-link token (same for both questions of a brief). |
| `sent_at`, `answered_at`, `expires_at` | timestamptz | Expires 7 days after sent. |

### 3.13 `outbound_emails` (idempotency ledger)

| Column | Type | Rules |
|---|---|---|
| `id` | uuid PK | |
| `brief_id` | uuid FK | Nullable (for non-brief emails like stats reminders). |
| `creator_id` | uuid FK | Nullable. |
| `email_type` | text | For example `brand_under_review`, `brand_clarification`, `creator_new_brief`, `intro_accepted`, `brand_declined`, `stats_reminder`. |
| `recipient_hash` | text | SHA-256 of lower-cased recipient. |
| `status` | `email_status` | |
| `provider_message_id` | text | Resend id. |
| `provider_error_code` | text | Nullable. Machine code when `status = failed` (e.g. `resend_http_422_validation_error`). Never a recipient address. |
| `created_at`, `sent_at` | timestamptz | |

Unique: `(brief_id, email_type, recipient_hash)` where `brief_id` is not null. Claim with `INSERT … ON CONFLICT DO NOTHING RETURNING` before sending (Gatekeeper pattern).

### 3.14 `email_suppressions`

| Column | Type |
|---|---|
| `email_hash` | text PK |
| `reason` | text (`bounce`, `complaint`, `manual`) |
| `created_at` | timestamptz |

### 3.15 `rate_limit_buckets`

| Column | Type |
|---|---|
| `bucket_key` | text PK (for example `brief_submit:<ip_hash>`) |
| `window_start` | timestamptz |
| `count` | int |

### 3.16 `audit_events`

| Column | Type | Rules |
|---|---|---|
| `id` | uuid PK | |
| `entity_type` | text | `brief`, `creator`, `agency`, `agency_creator`, `package` … |
| `entity_id` | uuid | |
| `action` | text | `brief.submitted`, `brief.screened`, `brief.accepted`, `brief.declined`, `creator.visibility_changed`, `creator.consent_recorded`, `stats.updated` … |
| `actor_type` | `actor_type` | |
| `actor_user_id` | uuid FK | Nullable. |
| `metadata` | jsonb | IDs and enums only. **No PII, no message text.** |
| `created_at` | timestamptz | |

## 4. Derived rules

- **"Last updated" on page** = `max(creator_stats.stat_updated_at)` for visible platforms.
- **Stale stats** = any visible platform with `stat_updated_at < now() - interval '30 days'`.
- **Can decide brief** (user U on creator C):
  - U is C's owner and (no active agency link or `approval_mode IN ('creator','either')`), or
  - U is a member of C's active agency and `approval_mode IN ('agency','either')`, or
  - U is platform admin.
- **Public page visible** = `visibility IN ('live','unlisted')`. Demo pages only through `/demo/[slug]?t=…`.
