# API routes

All API endpoints are **Next.js Route Handlers** under `app/api/`. Pages are listed too where they matter for routing.

Conventions:
- JSON in/out. Validate bodies and query params with Zod.
- Errors: `{ "error": { "code": "snake_case", "message": "…" } }` with proper HTTP status.
- Auth: Auth.js session cookie for creator/agency endpoints. Brands use **token links** (raw token in URL, hashed in DB).
- Public write endpoints: honeypot field + rate limit (Postgres `rate_limit_buckets`).
- Never return brand contact details to dashboard users before Accept. Never return screening details to brands.

## 1. Routing for `/@handle`

Instagram-style `/@handle` URLs: `proxy.ts` (Next.js 16 Node.js successor to middleware) rewrites `/@handle` → `/handle` (internal route folder `app/[handle]`) and `/@handle/brief` → `/handle/brief`. Reject handles without `@` at the root unless they are reserved app routes. The proxy also checks that the creator is `live` or `unlisted` (and `briefs_enabled` for `/brief`) so draft / `pending_review` / `demo_private` / unknown handles return **HTTP 404** (terminal styled HTML matching `app/not-found.tsx`) before the page shell streams. Auth gates for `/dashboard`, `/onboarding`, and `/admin` also run in the proxy so Cache Components cannot soft-200 a page-level `redirect()` / `notFound()`. Reserved handles: see [DATA_MODEL.md](DATA_MODEL.md) §3.4.

## 2. Public pages

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/` | – | Landing page |
| GET | `/@handle` | – | Public creator page (only `live` or `unlisted`; `unlisted` gets noindex) |
| GET | `/@handle/brief` | – | Brand brief form (404 if briefs disabled) |
| GET | `/demo/[slug]?t=token` | Demo token | Private demo/mockup page. `proxy.ts` timing-safe token check; invalid/missing → hard HTTP 404 + `X-Robots-Tag` / `Cache-Control: private, no-store`. Always noindex. |
| GET | `/clarify/[token]` | Clarify token | Brand answers clarifying questions |
| GET | `/brief-status/[token]` | Status token | Brand sees brief status (brand-safe wording) |
| GET | `/login`, `/verify` | – | Magic-link sign-in for creators/agencies only (open self sign-up; verify copy never reveals whether the email is known). No admin password form here. Signed-in visitors hitting `/login` redirect to `/admin`, `/onboarding`, or `/dashboard`. Send/resend UI cools down 5 minutes after a request; server enforces per-email cooldown + hourly IP login limit. |
| GET | `/onboarding` | Session | New users choose Creator or Agency and create their page/agency. Unauthenticated → **307** `/login?next=/onboarding` (safe same-origin `next` only). |
| GET | `/dashboard…` | Session | Creator/agency dashboard. Unauthenticated → **307** `/login?next=…` (current path). Incomplete setup → **307** `/onboarding`. |

## 3. Public API (brand)

### `POST /api/briefs`

Submit a brief.

Request:

```json
{
  "creatorHandle": "example-creator",
  "brandName": "Harbour Swim Co",
  "brandWebsiteUrl": "https://harbourswim.example",
  "contactName": "Sam",
  "contactEmail": "sam@harbourswim.example",
  "packageId": "uuid-or-null",
  "campaignStart": "2027-01-10",
  "campaignEnd": "2027-01-31",
  "campaignFlexible": false,
  "budgetRange": "band_label_or_prefer_not_to_say",
  "productUrl": "https://harbourswim.example/new-collection",
  "message": "We are launching…",
  "consentShareContact": true,
  "company": ""
}
```

`company` is the honeypot (must be empty).

Responses:
- `201` `{ "briefId": "…", "statusToken": "…", "message": "Your brief is under review" }`
- `400 validation_error`
- `403 briefs_disabled` — message `This creator is not accepting briefs right now.` (demo page, or live/unlisted with briefs off)
- `404 creator_not_found` — message `This creator page is not available.` (unknown handle, `draft`, `pending_review`, or other unpublished visibility)
- `429 rate_limited`

Server steps:
1. Validate, honeypot, rate limit (for example 5 per IP hash per hour, 3 per email per creator per day).
2. Load creator; reject if `visibility NOT IN ('live','unlisted')` or `briefs_enabled = false`.
3. Insert brief + status token hash.
4. Queue "under review" email (idempotent).
5. Trigger screening (inline with timeout, or `after()` in Next.js so the response is fast).

### `POST /api/briefs/clarify`

Request: `{ "token": "…", "answers": [{ "position": 1, "answer": "…" }, { "position": 2, "answer": "…" }] }`

- `200` ok → triggers one re-screen.
- `404 invalid_token` · `410 token_expired` · `409 already_answered`

### `GET /api/briefs/status?token=…`

Returns brand-safe status only: `{ "creatorDisplayName": "…", "submittedAt": "…", "status": "under_review | accepted | declined" }`

## 4. Dashboard API (creator / agency)

All require a session. Authorisation is checked in the service layer (`src/modules/briefs`, `src/modules/creators`, `src/modules/agencies`).

| Method | Path | Who | Description |
|---|---|---|---|
| GET | `/api/dashboard/briefs?status=&creatorId=&sort=` | Creator, agency member | List briefs the user may see. |
| GET | `/api/dashboard/briefs/[id]` | Creator, agency member | Brief detail incl. latest screening run, clarifications, internal note. Contact details only if `status = accepted`. |
| POST | `/api/dashboard/briefs/[id]/decision` | Approver (see approval_mode) | `{ "decision": "accepted" \| "declined", "declineReasonCategory"?: "…" }` |
| PATCH | `/api/dashboard/briefs/[id]/note` | Creator, agency member | `{ "internalNote": "…" }` |
| POST | `/api/dashboard/briefs/[id]/rescreen` | Creator, agency member (owner-scoped) | Manual re-screen if screening failed (`needs_review`). Rate-limited. Platform admins use `/api/admin/briefs/[id]/rescreen` for others' briefs. |

### Decision endpoint behaviour

1. Check user may decide (see [DATA_MODEL.md](DATA_MODEL.md) §4).
2. Transaction: set `status`, `decided_by_user_id`, `decided_by_role`, `decided_at`; write audit event.
3. If accepted → queue intro emails to brand and to creator/agency contact(s).
4. If declined → queue polite decline email to brand.
5. Idempotent: deciding an already-decided brief returns `409 already_decided`.

## 5. Page editor API

| Method | Path | Who | Description |
|---|---|---|---|
| GET | `/api/creators/[id]` | Owner, agency (if can edit) | Editor data |
| PATCH | `/api/creators/[id]/profile` | Owner, agency | Bio, photo, book-me-for, location |
| POST | `/api/creators/[id]/photo-upload` | Owner, agency (if can edit) | Mint Cloudflare R2 signed PUT URL for jpg/png/webp ≤ 2MB; returns `uploadUrl` + `publicUrl`. `503 not_configured` when R2 env unset (paste-URL fallback). |
| PUT | `/api/creators/[id]/stats` | Owner, agency | Replace/update platform stats; sets `stat_updated_at` |
| PUT | `/api/creators/[id]/past-brands` | Owner, agency | Ordered list |
| POST/PATCH/DELETE | `/api/creators/[id]/packages[…]` | Owner, agency | Packages CRUD incl. display mode |
| PUT | `/api/creators/[id]/no-go` | Owner, agency | No-go categories |
| PATCH | `/api/creators/[id]/visibility` | **Platform admin** | Change `draft/demo_private/live/unlisted`, briefs enabled (respects consent) |
| POST | `/api/creators/[id]/stats-reminder` | **Platform admin** | Optional E9 send when visible stats are stale (at most weekly per recipient; no cron in MVP) |

## 6. Agency API

| Method | Path | Who | Description |
|---|---|---|---|
| GET | `/api/agencies/[id]` | Member | Agency + roster + team |
| POST | `/api/agencies/[id]/members` | Admin | Invite member by email |
| DELETE | `/api/agencies/[id]/members/[userId]` | Admin | Remove member |
| POST | `/api/agencies/[id]/creators` | Admin | Invite/link creator to roster |
| PATCH | `/api/agencies/[id]/creators/[creatorId]` | Admin, creator owner | `approval_mode`, `agency_can_edit`, `show_managed_by_badge`, end link |

## 6b. Onboarding API (self sign-up)

| Method | Path | Who | Description |
|---|---|---|---|
| POST | `/api/onboarding/creator` | Signed-in product user without a page | Create creator page with `visibility = pending_review`, ownership verification code (`DD-XXXX`). Response includes the code once. Page is **not** public (404) until a platform admin approves. |
| POST | `/api/onboarding/agency` | Signed-in product user without an agency | Create agency (caller becomes admin) + optional roster invites by existing handles (`invited` until creator accepts). |

Creator onboarding body (Zod): `handle`, `displayName`, optional `bio`, `niche`, `bookMeFor`, `stats` (empty follower count → "Not visible"), `packages`, `noGoRules`, `ownershipVerificationMethod` (`bio_code` \| `profile_link`), optional `ownershipProofUrl`.

Agency onboarding body: `name`, optional `websiteUrl`, optional `inviteCreatorHandles[]`.

## 7. Platform / system

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/api/health` | – | `{ "ok": true }` + DB ping |
| GET | `/api/health/llm` | `Authorization: Bearer $ADMIN_TOKEN` **or** platform-admin session | Provider health probe (Gatekeeper pattern) |
| POST | `/api/webhooks/resend` | Resend/Svix signature (`svix-id`, `svix-timestamp`, `svix-signature`) + `RESEND_WEBHOOK_SECRET` | Bounces/complaints (`email.bounced`, `email.complained`, optional `suppression.added`) → hashed `email_suppressions`. Empty secret → `503 webhook_not_configured`. Invalid sig → `401 invalid_signature`. |
| GET | `/admin` | Platform admin session | Unauthenticated → Credentials email+password form (**200**). Signed-in non-admins → styled **HTTP 404**. |
| GET | `/admin/…` | Platform admin session | Nested admin UI. Unauthenticated → **307** `/admin`. Signed-in non-admins → styled **HTTP 404**. |
| POST | `/api/admin/pages/[creatorId]` | Admin session **or** `ADMIN_TOKEN` | Moderate page: `approve` / `reject`(+reason email) / `suspend` / `unpublish` / `set_visibility` / `verify_ownership`. Non-admins → 404. |
| PATCH | `/api/admin/users/[userId]` | Admin session **or** `ADMIN_TOKEN` | `{ isPlatformAdmin?, disabled? }` |
| DELETE | `/api/admin/briefs/[id]` | Admin session **or** `ADMIN_TOKEN` | Delete brief (+ cascade). |
| POST | `/api/admin/briefs/[id]/rescreen` | Admin session **or** `ADMIN_TOKEN` | Re-screen any brief (`pending` / `needs_review` / `screened`). Audit-logged (`admin_rescreen`). Rate-limited. |
| POST | `/api/admin/demos` | Admin session **or** `ADMIN_TOKEN` | Create `demo_private` page; returns raw `token` + `demoUrl` once. |
| POST | `/api/admin/demos/[creatorId]/disable` | Admin session **or** `ADMIN_TOKEN` | Disable demo (draft + clear token). |
| POST | `/api/admin/demo/[creatorId]/rotate-token` | `Authorization: Bearer $ADMIN_TOKEN` **or** Auth.js session with `users.is_platform_admin` | New demo token; old link stops working. Response includes raw `token` + `demoUrl` once. |
| POST | `/api/admin/demo/[creatorId]/consent` | `Authorization: Bearer $ADMIN_TOKEN` **or** Auth.js session with `users.is_platform_admin` | Body `{ "status": "not_requested\|requested\|granted\|declined", "note": "…" }`. Note required for granted/declined. |
| GET/POST | `/api/auth/[...nextauth]` | – | Auth.js handlers (magic link). Open sign-up by default (`AUTH_INVITE_ONLY=false`). Returns `503 auth_not_configured` when `AUTH_SECRET` or `DATABASE_URL` is missing. |
| POST | `/api/cron/stats-reminders` | `Authorization: Bearer $CRON_SECRET` | Weekly E9 sweep for stale stats. Idempotent via email ledger. Empty secret → `503`. Production schedule: Railway service `stats-reminders-cron`, crontab `0 9 * * 1` **UTC** (see [RAILWAY_DEPLOY.md](RAILWAY_DEPLOY.md)). |

## 8. Common error codes

| Code | HTTP | Meaning |
|---|---|---|
| `validation_error` | 400 | Zod failed |
| `unauthenticated` | 401 | No session |
| `invalid_signature` | 401 | Resend webhook signature missing/invalid |
| `forbidden` | 403 | Not allowed for this resource |
| `briefs_disabled` | 403 | Page does not accept briefs (demo or live/unlisted with briefs off) |
| `creator_not_found` | 404 | Unknown or unpublished creator (`draft` / `pending_review`) |
| `not_found` | 404 | Resource missing, hidden demo, or non-admin hitting `/api/admin/*` |
| `already_decided` | 409 | Brief already accepted/declined |
| `already_answered` | 409 | Clarification already submitted |
| `already_member` | 409 | User already on the agency team |
| `already_linked` | 409 | Creator already on this agency roster |
| `active_elsewhere` | 409 | Creator already has an active agency link |
| `last_admin` | 409 | Cannot remove the last agency admin |
| `invalid_transition` | 409 | Roster status change not allowed |
| `token_expired` | 410 | Token expired |
| `rate_limited` | 429 | Too many requests |
| `screening_unavailable` | 503 | Both LLM providers failed (only for manual rescreen) / DB unavailable |
| `webhook_not_configured` | 503 | `RESEND_WEBHOOK_SECRET` empty |
| `auth_not_configured` | 503 | Auth.js missing `AUTH_SECRET` / `DATABASE_URL` |
