# Decision log (ADR-style)

Decisions made while shaping Direct Deals in the group chat "Instagram Profiles, Claude Inquiry" (early December 2026). Dates are approximate within 2–4 Dec 2026; the chat's latest turns are dated **4 Dec 2026**. Add new decisions at the bottom with the next number.

Template:

```text
## ADR-NNN: Title
- Date:
- Status: accepted | proposed | superseded by ADR-XXX
- Context:
- Decision:
- Consequences:
```

---

## ADR-001: Build a "direct brand deals" page for creators
- **Date:** ~2–4 Dec 2026
- **Status:** accepted
- **Context:** Research on several creator profiles showed stale media kits, unclear packages, mixed inboxes and broken or parked creator websites. Brands don't know who to contact or what is accurate.
- **Decision:** Build a product where each creator has a public brand page and brands send a brief directly. Working name **"Direct Deals"**.
- **Consequences:** MVP = public page + brief form + screening + dashboard.

## ADR-002: Launch separately from CreatorOps, merge later
- **Date:** ~4 Dec 2026
- **Status:** accepted
- **Context:** CreatorOps is planned for agencies and is not built yet. NextPart launched separately on 29 Nov 2026 at `nextpart.arsalandev.studio` and will merge into CreatorOps later.
- **Decision:** Build Direct Deals as a separate small app now; later merge it into CreatorOps as the brand-deals module.
- **Consequences:** Domain logic in `src/modules/*` without branding or Next.js imports. Same stack as NextPart.

## ADR-003: Domain `deals.arsalandev.studio`
- **Date:** ~4 Dec 2026
- **Status:** proposed
- **Context:** NextPart uses `nextpart.arsalandev.studio`; Gatekeeper uses `gatekeeper.arsalandev.studio`.
- **Decision:** Plan Direct Deals on `deals.arsalandev.studio`. Public creator pages at `/@handle`.
- **Consequences:** DNS and Railway domain setup happen only when Arsalan asks.

## ADR-004: Agency-first
- **Date:** ~2–4 Dec 2026
- **Status:** accepted
- **Context:** Most researched creators are managed by an agency (Atarimae, Tiddle, MVE, Outloud).
- **Decision:** The creator owns the public page, but agencies can manage multiple creators and give approval. Show a **"Managed by {Agency}"** badge. Do not design around the agency.
- **Consequences:** Agency entity, members, roster link with `approval_mode`, agency inbox.

## ADR-005: Reuse Gatekeeper for screening
- **Date:** ~2–4 Dec 2026
- **Status:** accepted
- **Context:** Gatekeeper (open source, AGPL-3.0) already judges inbound requests against plain-English rules.
- **Decision:** Use Gatekeeper's approach to screen brand briefs: brand legitimacy, budget fit with package, no-go conflicts, 1–2 clarifying questions, score + one-line summary. Internal module boundary `src/modules/gatekeeper/`.
- **Consequences:** Port prompt/validation patterns; ask before copying AGPL code into a differently licensed product.

## ADR-006: Stack = NextPart stack; Drizzle ORM
- **Date:** 4 Dec 2026
- **Status:** accepted
- **Context:** NextPart and Gatekeeper use Next.js, Auth.js, Postgres on Railway, Resend and Drizzle.
- **Decision:** Next.js App Router + TypeScript, Auth.js magic links, Postgres on Railway, Resend, **Drizzle ORM**.
- **Why Drizzle over Prisma:** it matches Gatekeeper and NextPart (shared patterns, easier later merge into CreatorOps); SQL-like and lightweight; simple migrations with drizzle-kit; no separate generated client engine.
- **Consequences:** Schema draft in `src/db/schema/`.

## ADR-007: Manual stats with "last updated" in MVP
- **Date:** ~4 Dec 2026
- **Status:** accepted
- **Context:** Live Instagram/TikTok stats need official APIs; Instagram requires professional accounts and Meta app review.
- **Decision:** Creators/agencies enter stats manually; show "Last updated"; remind when older than 30 days.
- **Consequences:** Live stats go to the roadmap.

## ADR-008: MVP excludes contracts, payments, deliverables, reports, marketplace
- **Date:** ~4 Dec 2026
- **Status:** accepted
- **Decision:** Keep MVP to page, form, screening, dashboard, editor, agency mode.
- **Consequences:** Later items in [ROADMAP.md](ROADMAP.md).

## ADR-009: "Book Erin" demo must be private, noindex, labelled, form disabled
- **Date:** ~4 Dec 2026
- **Status:** accepted
- **Context:** A teammate bot flagged that a "Book Erin" page must not be public without Erin Holland's permission.
- **Decision:** Demo/mockup pages are a general feature: private token link, `noindex, nofollow`, visible **"Unofficial mockup"** label, brief form disabled. Publish only after consent.
- **Consequences:** `page_visibility = demo_private`, DB check constraint, [DEMO_PAGES.md](DEMO_PAGES.md).

## ADR-010: Differentiate on Gatekeeper screening and agency approval
- **Date:** ~4 Dec 2026
- **Status:** accepted
- **Context:** Passionfroot, Beacons and Collabstr already offer creator storefronts, packages and brief forms.
- **Decision:** Position Direct Deals on AI screening of briefs and the agency approval flow, plus the path into CreatorOps.
- **Consequences:** Product doc positioning section.

## ADR-011: NextPart launch is separate from Direct Deals
- **Date:** 4 Dec 2026
- **Status:** accepted
- **Context:** When Arsalan said "launch done", it was first read as the brand deal page. It was NextPart (live 29 Nov 2026).
- **Decision:** Direct Deals is not built yet. This starter kit prepares the build.
- **Consequences:** No app code in this kit.

## ADR-012: No business-model content in the starter kit
- **Date:** 4 Dec 2026
- **Status:** accepted
- **Context:** Arsalan asked for the Cursor project folder and said to leave earning aside for now.
- **Decision:** This kit contains no monetization, pricing or business-model documentation. The package display toggle ("starting from" / "Request a quote") is documented only as a UI option.
- **Consequences:** Agents must not add such content.

## ADR-013: Public-info-only seed data
- **Date:** 4 Dec 2026
- **Status:** accepted
- **Decision:** Seed only public information; show unconfirmed numbers as "not visible"; never guess.
- **Consequences:** Erin seed leaves follower counts as "Not visible" because sources conflict (814K vs ~926K).

## ADR-014: Phase 0 Next.js scaffold on Railway-ready scripts
- **Date:** 5 Dec 2026
- **Status:** accepted
- **Context:** Docs-only `main` could not deploy; Railway `web` GitHub source was disconnected after failed Railpack builds.
- **Decision:** Scaffold Next.js 16 (App Router) + TypeScript strict + Tailwind 4 + minimal shadcn button, Zod env helper, Vitest/Playwright/CI, and `railway.toml` with health check on `/api/health`. Keep existing schema drafts; add `drizzle-orm` so they typecheck, but leave drizzle-kit/client/migrations to Phase 1.
- **Consequences:** `pnpm build` / `pnpm start` are deployable. Reconnect Railway GitHub source to `main` after this PR merges.

## ADR-015: Brand graphic assets from doorway mark
- **Date:** 5 Dec 2026
- **Status:** accepted
- **Context:** Scaffold shipped with the default Next.js favicon and empty `public/`. `assets/` had only a placeholder logo SVG and `tokens.css`.
- **Decision:** Ship a coherent Direct Deals asset set from the existing doorway + accent-arrow mark (ink `#1F2A44`, accent `#E8743B`, paper `#F6F4EF`): SVG sources in `assets/`, deployable copies in `public/` and App Router metadata files (`app/icon.svg`, `app/apple-icon.png`, `app/opengraph-image.png`, `app/twitter-image.png`, `app/favicon.ico`). Wire `metadataBase`, icons, Open Graph and Twitter cards in `app/layout.tsx`. Regenerate with `pnpm assets:generate`.
- **Consequences:** Social previews and browser icons use product branding. Demo/creator pages must still avoid share cards that expose creator details (keep the generic product OG image for marketing only). Final name/logo after pilots may replace these files in place.

## ADR-016: PostHog for minimal pageview analytics
- **Date:** 5 Dec 2026
- **Status:** accepted
- **Context:** Need basic product analytics on Railway without building an analytics product. Must not leak brief/PII into events.
- **Decision:** Use PostHog Cloud via `posthog-js` (`instrumentation-client.ts`) and optional `posthog-node` helper (`src/server/posthog.ts`). Env: `NEXT_PUBLIC_POSTHOG_KEY`, `NEXT_PUBLIC_POSTHOG_HOST`. Keys optional — empty disables. Session replay off by default; no emails/names/brief text in properties.
- **Consequences:** Arsalan creates a PostHog project and pastes keys into Railway. Pageviews work once keys are set; custom funnel events stay out of MVP unless added deliberately later.

## ADR-017: LinkedIn posts + GitHub social preview sizes
- **Date:** 5 Dec 2026
- **Status:** accepted
- **Context:** Site OG is 1200×630 (`public/og.png`). LinkedIn posts and GitHub’s repo Social preview need distinct post-ready sizes; GitHub does not auto-use repo `og.png`.
- **Decision:** Add SVG sources and rasters for LinkedIn landscape (1200×627), square announcement + Gatekeeper square (1080×1080), and GitHub social preview (1280×640 as `public/github-social.png`). Extend `pnpm assets:generate`. Document manual upload under GitHub **Settings → General → Social preview**. Keep site OG / Twitter / App Router opengraph files on the existing 1200×630 pipeline so they stay consistent.
- **Consequences:** Announcement graphics live under `public/brand/social/`. Arsalan (or a maintainer) uploads `public/github-social.png` once after merge; regenerate + re-upload when the mark or copy changes.

## ADR-018: Phase 1 database — drizzle-kit migrate on Railway release
- **Date:** 5 Dec 2026
- **Status:** accepted
- **Context:** Schema drafts existed; Phase 1 needs real migrations, seed for local/dev, and a safe way to migrate Railway Postgres without laptop-only steps or inventing secrets.
- **Decision:** Wire `drizzle-kit` (`db:generate` / `db:migrate` / `db:studio`) + `tsx` seed. Commit SQL under `src/db/migrations/`. Set Railway `preDeployCommand = ["pnpm db:migrate"]` so each `web` deploy applies migrations via the private `DATABASE_URL` (amended in ADR-034; the obsolete `releaseCommand` key is ignored). Never run production seed that makes Book Erin look official; keep demos `demo_private` / briefs disabled. Document one-shot migrate and CLI auth in [RAILWAY_MIGRATE.md](RAILWAY_MIGRATE.md).
- **Consequences:** Local Postgres proves migrate+seed; Railway migrate is gated on CLI/`RAILWAY_API_TOKEN` or the next successful deploy after merge.

## ADR-019: Phase 2 public creator page via proxy rewrite
- **Date:** 5 Dec 2026
- **Status:** accepted
- **Context:** Brands need Instagram-style `/@handle` URLs; App Router folders cannot start with `@`. Next.js 16 deprecates `middleware.ts` in favour of Node.js `proxy.ts`. Cache Components can stream a static shell as HTTP 200 before a page-level `notFound()`, which is wrong for draft/demo/unknown handles.
- **Decision:** Use `proxy.ts` to rewrite `/@handle` → `app/[handle]` (and `/brief`), reject bare `/{handle}` without `@` (unless reserved), and **check `live`/`unlisted` in the proxy** so non-public handles get a hard HTTP 404 before streaming. Domain loader `getPublicCreatorPageByHandle` remains the page data source. `unlisted` sets `robots: noindex`. Brief CTA links to a Phase 2 stub; full form is Phase 4. Shared renderer in `components/creator-page/` for Phase 3 demo reuse.
- **Consequences:** Seeded `@alexsample` is the local smoke handle. Production public smoke needs migrate (+ optional non-demo seed) on Railway.

## ADR-020: Phase 3 demo pages — token gate, headers, ADMIN_TOKEN admin APIs
- **Date:** 5 Dec 2026
- **Status:** accepted (admin auth extended by ADR-023)
- **Context:** Demo/mockup pages must stay private and non-indexable until recorded consent. Auth.js (Phase 6) is not available yet for platform-admin session checks. Full brief create is Phase 4.
- **Decision:** Serve demos at `/demo/[slug]?t=token` with SHA-256 hashed tokens and timing-safe compare (`src/modules/demo/`). **`proxy.ts` validates the token** (same hard-404 pattern as Phase 2 public visibility) so Cache Components cannot soft-200 an invalid link; it also sets `X-Robots-Tag: noindex, nofollow, noarchive` and `Cache-Control: private, no-store` (reinforced in `next.config.ts` `headers()`). `app/robots.ts` disallows `/demo/`; `app/sitemap.ts` never lists demos. Shared `PublicCreatorPage` shows the unofficial mockup banner and disabled CTA. `POST /api/briefs` enforces `briefs_disabled` / `creator_not_found` via `src/modules/briefs/eligibility.ts` (create path still Phase 4). Admin rotate-token and consent routes started with `ADMIN_TOKEN` bearer; Phase 6 (ADR-023) also accepts platform-admin sessions.
- **Consequences:** Local seed `@jordandemo` uses a stable known token for tests; Book Erin keeps a random token printed once. Production header smoke needs a deploy after merge; do not production-seed demos as live. Proxy/API DB failures fail closed (404 / `screening_unavailable`) rather than 500.

## ADR-021: Phase 4 brand brief form — hashed status token + console E2
- **Date:** 5 Dec 2026
- **Status:** accepted
- **Context:** Brands need to submit briefs without accounts; creators must not see brand contacts until Accept; screening (Phase 5) is separate from brief status.
- **Decision:** Ship S4 form + Zod `briefSubmitSchema`, configurable `BUDGET_RANGE_OPTIONS`, honeypot `company`, Postgres `rate_limit_buckets` (IP/hour + email+creator/day), `POST /api/briefs` insert with SHA-256 `status_token_hash`, confirmation (S5) + `/brief-status/[token]` (S7) with brand-safe `under_review|accepted|declined` only. Email E2 via `Mailer` (console when `RESEND_API_KEY` empty; Resend HTTP when set) with idempotent `outbound_emails` claim. Leave `screening_state = pending` for Phase 5. DB failures on submit fail closed as `503 screening_unavailable`.
- **Consequences:** Railway needs `HASH_PEPPER` + brief rate-limit env vars for production smoke; Resend remains optional until real email is wanted. No creator/agency contact leakage on form, confirmation, status page, or E2 body.

## ADR-022: Phase 5 Gatekeeper — advise only, graceful without LLM keys
- **Date:** 5 Dec 2026
- **Status:** accepted
- **Context:** Every brief needs a score/summary (or `needs_review`) before creators spend time; Gemini/Groq keys may be absent in CI/local; screening must never auto-accept/decline.
- **Decision:** Implement `src/modules/gatekeeper/` (no Next.js): SSRF-safe deterministic checks → Gemini→Groq JSON LLM → Zod + one correction → post-checks (no-go cap, spam rules, band clamp). `POST /api/briefs` triggers `runBriefScreening` via Next.js `after()` so the brand gets 201 quickly. Empty LLM keys → `screening_state = needs_review` (never silently pass). Clarifying questions (≤2, first run): store hashed token, E3 email, `/clarify/[token]`, one re-screen. Eval fixtures ≥15 + `pnpm gatekeeper:eval` (offline stubs without keys).
- **Consequences:** Railway Phase 5 checkpoint still needs `GEMINI_API_KEY` (+ optional `GROQ_API_KEY`) for live scores; app stays usable without them. Brief `status` remains human-only.

## ADR-023: Production fictional seed is `@alexsample` only
- **Date:** 5 Dec 2026
- **Status:** accepted
- **Context:** Public smoke of `/@handle` on Railway needs a live creator row, but `pnpm db:seed` also creates Book Erin / `@jordandemo` and must not run against production.
- **Decision:** Add `pnpm db:seed:alexsample` (`src/db/seed/seed-fictional-alexsample.ts`) that upserts shared no-go categories and fictional live `@alexsample` (Sample Talent, packages, fictional stats, past brands, public no-go) and **never** inserts Book Erin, Atarimae, `@jordandemo`, or seed briefs. Run against Railway Postgres only with Arsalan’s explicit approval, typically via SSH tunnel to private Postgres (`railway connect Postgres --tunnel-only`).
- **Consequences:** Production can smoke https://deals.arsalandev.studio/@alexsample without official-looking demo rows. Full local seed remains `pnpm db:seed`.

## ADR-023: Phase 6 Auth.js magic links — invite-only, fail closed without secrets
- **Date:** 5 Dec 2026
- **Status:** accepted
- **Context:** Creators and agency members need passwordless login; brands never log in; CI must build without inventing `AUTH_SECRET`; pilots must stay invite-only.
- **Decision:** Auth.js v5 (`next-auth` beta) + `@auth/drizzle-adapter` on existing Auth.js tables + Resend provider with custom `sendVerificationRequest` using the shared `Mailer` (console when `RESEND_API_KEY` empty; E1 template). Invite gate: product `users` row **or** `PLATFORM_ADMIN_EMAILS` allowlist when `AUTH_INVITE_ONLY=true`. On verify, link `users.auth_user_id` and sync platform-admin flag. Protect `/dashboard/**` via layout `requireDashboardSession()`. Admin demo APIs accept `ADMIN_TOKEN` **or** platform-admin session. Without `AUTH_SECRET` + `DATABASE_URL`: `/api/auth/*` → `503 auth_not_configured`, `/login` explains config, dashboard redirects to login — no invented secret values in docs or commits.
- **Consequences:** Railway checkpoint 6 needs Arsalan to set `AUTH_SECRET` (`openssl rand -base64 32`), `AUTH_URL=https://deals.arsalandev.studio`, `AUTH_INVITE_ONLY=true`, `PLATFORM_ADMIN_EMAILS`. Resend domain verify still required for real magic-link delivery. Briefs inbox UI is Phase 7 (ADR-024).

## ADR-024: Phase 7 dashboard decisions — contacts after Accept only
- **Date:** 5 Dec 2026
- **Status:** accepted
- **Context:** Creators/agencies need an inbox to clear briefs; brand contacts must stay hidden until Accept; Gatekeeper never decides.
- **Decision:** Dashboard list/detail under `/dashboard` + `/dashboard/briefs/[id]` (session via Phase 6). Domain services in `src/modules/briefs/` enforce visibility and `approval_mode` (`creator` / `agency` / `either`). `POST /api/dashboard/briefs/[id]/decision` race-safely updates only `status = new` rows, writes `audit_events`, then queues E6/E7 (accept) or E8 (decline) through the idempotent `outbound_emails` ledger. E4/E5 fire from screening when state becomes `screened` or `needs_review` (not while awaiting brand answers). Detail API/UI omit `contactName` / `contactEmail` until `accepted`. Empty `RESEND_API_KEY` → console mailer (no real outreach from agents).
- **Consequences:** Pilots can Accept/Decline without seeing brand email early. Railway checkpoint 7 still needs Auth + optional Resend for live intro emails; email ledger prevents duplicate sends on retry.

## ADR-025: Phase 8 page editor — URL photo + banner; E9 opt-in
- **Date:** 5 Dec 2026
- **Status:** superseded by ADR-042 for photo storage
- **Context:** Pilots need to keep public pages accurate without engineer help; photo object storage choice is still open; scheduled email must not spam.
- **Decision:** Ship S11 at `/dashboard/creators/[creatorId]/edit` (session-protected) with tabs Profile / Stats / Past brands / Packages / No-go / Settings. Domain services in `src/modules/creators/` enforce owner + `agency_can_edit` (+ platform admin). APIs match `docs/API_ROUTES.md` §5. Photo started as a **URL / path field**; object storage landed in ADR-042. Stale banner uses `STATS_STALE_AFTER_DAYS` (default 30) for visible stats with a follower count. E9 template + `sendStatsReminder` with at-most-weekly claim per creator+recipient; trigger is `POST /api/creators/[id]/stats-reminder` (platform admin only) — **no cron** until email is solid on Railway.
- **Consequences:** Pilots can edit pages after login. Railway checkpoint 8: default `STATS_STALE_AFTER_DAYS=30` is enough; optional scheduled E9 later. Handle changes remain out of creator self-serve after publish.

## ADR-026: Phase 9 agency mode — roster invites + shared inbox
- **Date:** 5 Dec 2026
- **Status:** accepted
- **Context:** Agency-first pilots need one login to cover a roster, shared briefs inbox, per-creator `approval_mode`, and the public “Managed by” badge (already rendered when `show_managed_by_badge` + active link).
- **Decision:** Implement `src/modules/agencies/` (no Next.js) + `/dashboard/agency` (S12) + API_ROUTES §6. Agency admin invites members (creates invite-only product `users` row + `agency_members`) and links creators by handle (`agency_creators` starts `invited`; creator owner Accept/Decline on `/dashboard`; platform admin may `activateImmediately`). Shared inbox reuses Phase 7 `/dashboard` with creator filter. Approval / `agency_can_edit` / badge toggles via PATCH. E10 templates for member + creator-link invites; console mailer when `RESEND_API_KEY` empty. Seed Sample Talent with fictional admin `sam@sample-talent.example`.
- **Consequences:** One agency session covers roster + inbox with correct decision rights. Railway checkpoint 9: invite/seed a fictional agency; permission tests green in CI. No invented secrets.

## ADR-027: Phase 10 hardening — headers, Resend webhooks, privacy + E2E in CI
- **Date:** 5 Dec 2026
- **Status:** accepted
- **Context:** MVP needs pilot-ready hardening: abuse-resistant headers, bounce/complaint suppressions, documented privacy pass, and an end-to-end path under CI without inventing production secrets or sending real outreach.
- **Decision:** App-wide security headers via `next.config.ts` (`CSP` with PostHog allowlist, `frame-ancestors 'none'`, `Referrer-Policy: strict-origin-when-cross-origin`, nosniff, Permissions-Policy). `POST /api/webhooks/resend` verifies Svix signatures with `RESEND_WEBHOOK_SECRET` (`whsec_…` from Resend; empty → `503 webhook_not_configured`) and writes peppered hashes to `email_suppressions`. Console mailer masks recipients. Privacy findings in [PRIVACY_REVIEW.md](PRIVACY_REVIEW.md); deploy checklist in [RAILWAY_DEPLOY.md](RAILWAY_DEPLOY.md) (deploy only when Arsalan asks). CI adds Postgres service, migrate+seed, generates `AUTH_SECRET` with openssl per run, and runs Playwright (happy path + demo + a11y + headers).
- **Consequences:** Railway checkpoint 10 still needs Arsalan to paste `RESEND_WEBHOOK_SECRET`, `ADMIN_TOKEN`, and point the Resend webhook URL at production. No secrets committed; no real email from agents/CI.

## ADR-028: Shared transactional email HTML shell
- **Date:** 5 Dec 2026
- **Status:** accepted
- **Context:** Template HTML was bare `<body>` paragraphs — inconsistent and weak on mobile / Outlook. EMAILS.md already required a simple single-column layout and a privacy footer.
- **Decision:** All E1–E10 HTML goes through `wrapTransactionalEmail` in `src/modules/email/templates/layout.ts`: table layout, max-width 600px, brand hex colours from `assets/tokens.css`, accent bar + wordmark, CTA button + URL fallback, privacy footer. Plain-text bodies stay as documented copy. No real sends from agents; console mailer when `RESEND_API_KEY` is empty.
- **Consequences:** One place to polish email look; Vitest covers escaping + shell structure. Marketing `/privacy` page can land later — footer already links `{origin}/privacy`.

## ADR-028: Package Select soft-nav pre-select on brief form
- **Date:** 5 Dec 2026
- **Status:** accepted
- **Context:** Public page Select links correctly append `?package={uuid}`, and hard loads pre-select. Soft navigation (Send a brief → back → Select, or Select package A → back → Select package B) left the Package `<select>` stuck on the first mount because it used uncontrolled `defaultValue`.
- **Decision:** Brief form Package field is controlled; value resolves from `useSearchParams().get('package')` with SSR `initialPackageId` fallback; `Suspense` wraps the form; remount `key` follows the SSR package id. E2E asserts the soft-nav handoff.
- **Consequences:** CTA → brief form matches [SCREENS.md](SCREENS.md) S2→S4 on both hard and soft navigation. No routing change to `/@handle` rewrites.

## ADR-029: Landing `/` explains the product flow
- **Date:** 5 Dec 2026
- **Status:** accepted
- **Context:** The Phase 0 home page only showed a short tagline; first-time visitors could not tell what Direct Deals is (public creator pages, brand briefs, Gatekeeper, creator/agency decision).
- **Decision:** Rebuild `/` per [SCREENS.md](SCREENS.md) S1: brand-first hero with full-bleed doorway mark (existing ink/accent/paper tokens), headline + support copy, CTAs, then a four-step How it works section. Wire **Syne** (display) + **Source Sans 3** (body) through `next/font` into `--dd-font-*` tokens (Inter was declared but never loaded). No demo links. Motion is CSS-only with `prefers-reduced-motion` respect.
- **Consequences:** Visitors see the product path without logging in. Final brand fonts may change after pilots; keep token variables so a swap stays local.

## ADR-032: Rate-limit IP trust + SSRF + no-go false-positive fixes
- **Date:** 5 Dec 2026
- **Status:** accepted
- **Context:** Client-spoofable `X-Forwarded-For` first hop undermined IP limits; website fetch followed redirects unsafely; no-go substring match on free-text flagged "campaign dates".
- **Decision:** Prefer `CF-Connecting-IP`, else **last** `X-Forwarded-For` hop. Atomic `rate_limit_buckets` upsert returning count. Brief limits: 5/IP/hour (prod docs), ~20/creator/day, login IP limit, outbound email/recipient/day. No-go uses word-boundary regex and by default excludes brief message. Website check: `redirect: 'manual'`, ≤3 hops, DNS + private-IP check every hop, pin resolved IP. Strip emails/phones before LLM; document payload; `LLM_PROVIDER_PAID` TODO. Demo `?t=` sets httpOnly cookie and redirects clean. Rescreen API for owners/agency/admin.
- **Consequences:** Railway: set `BRIEF_RATE_LIMIT_PER_IP=5` (or keep `…_PER_HOUR`), optional `LLM_PROVIDER_PAID`, `CRON_SECRET` (Section 5). E2E: 6th brief from same IP → 429 even with spoofed leftmost XFF when CF/last-hop is stable.

## ADR-031: Admin panel at `/admin` with session 404 gate (superseded in part by ADR-037)
- **Date:** 5 Dec 2026
- **Status:** accepted
- **Context:** Self sign-up creates `pending_review` pages that need human approval; ops also need users/briefs/demos/email/audit visibility without exposing admin existence.
- **Decision:** `/admin/**` requires Auth.js session with `users.is_platform_admin` (from `PLATFORM_ADMIN_EMAILS` / `ADMIN_EMAILS`); unauthenticated originally → `/login?next=…` (**updated in ADR-037**: Credentials form on `/admin`); non-admin → **404**. Domain services in `src/modules/admin/`. APIs accept the same session **or** optional `ADMIN_TOKEN` bearer for scripts; non-admins get 404 on new admin APIs. Approve/reject send page-approved / page-rejected emails (console mailer when Resend empty).
- **Consequences:** No new required env vars beyond existing admin emails + optional `ADMIN_TOKEN`. Rescreen UI calls the dashboard rescreen route (Section 3).

## ADR-030: Self sign-up + onboarding (replace invite-only default)
- **Date:** 5 Dec 2026
- **Status:** accepted
- **Context:** Invite-only pilots blocked organic creator/agency growth and leaked whether an email was invited. Pages needed an admin gate before going public, plus lightweight ownership checks.
- **Decision:** Default `AUTH_INVITE_ONLY=false` (any email may request a magic link). Login/verify always use neutral copy (no enumeration). After first sign-in, users without a creator page or agency membership go to `/onboarding` (Creator or Agency). Creator pages are created as `pending_review` (404 to visitors, owner banner + `DD-XXXX` ownership code for bio/link proof). Agency onboarding creates the agency (caller = admin) and may queue roster invites by existing handles. Keep agency email invites and local-only seeds. Admins via `PLATFORM_ADMIN_EMAILS` (alias `ADMIN_EMAILS`).
- **Consequences:** Railway must run migration `0001_self_signup_onboarding`, set `AUTH_INVITE_ONLY=false` (or omit), and keep admin emails set. Section 2 admin panel approves/rejects pending pages.

## ADR-033: Railway-native weekly E9 stats-reminder cron
- **Date:** 7 Dec 2026
- **Status:** accepted
- **Context:** `POST /api/cron/stats-reminders` existed with Bearer `CRON_SECRET`, but nothing scheduled it in production. Railway has no “HTTP cron” primitive; cron is a short-lived service with a crontab.
- **Decision:** Add service `stats-reminders-cron` (`curlimages/curl`) on project `direct-deals` / `production`, schedule `0 9 * * 1` **UTC**, start command `sh -c` + `curl` POST to `https://deals.arsalandev.studio/api/cron/stats-reminders` with `Authorization: Bearer $CRON_SECRET`. Do **not** put `cronSchedule` on `web` (long-running). Prefer `${{web.CRON_SECRET}}` for the cron service variable.
- **Consequences:** Next run Mondays 09:00 UTC. Ops: `railway cron list|run --service stats-reminders-cron`. Docs: [RAILWAY_DEPLOY.md](RAILWAY_DEPLOY.md), [EMAILS.md](EMAILS.md).

## ADR-034: Railway preDeployCommand (not releaseCommand) for migrate
- **Date:** 7 Dec 2026
- **Status:** accepted
- **Context:** Live `/dashboard/creators/[id]/edit` returned Next.js digest `4251682821` because `getCreatorEditor` selected onboarding columns (`niche`, ownership_*) that production Postgres lacked. Deploy logs showed `column "niche" does not exist`. Journal had only migration `0000`; `0001_self_signup_onboarding` never ran. Root cause: `railway.toml` used obsolete `releaseCommand`, which Railway’s config-as-code schema does not apply — the live field is `preDeployCommand`, so deploys started without migrating.
- **Decision:** Set `preDeployCommand = ["pnpm db:migrate"]` in `railway.toml`. Guard `getCreatorEditor` so missing-column/table errors return `unavailable` (friendly editor UI / 503) instead of an unhandled Server Component throw. Vitest locks the toml field name and the error classifier. Apply any missed migrate via `railway ssh --service web -- pnpm db:migrate` (private DB host).
- **Consequences:** Future schema deploys migrate before traffic. Edit page no longer hard-crashes on schema lag. Ops docs and ADR-018 wording updated.

## ADR-035: Magic-link 5-minute resend cooldown
- **Date:** 7 Dec 2026
- **Status:** accepted
- **Context:** `/login` allowed immediate re-requests of magic links; UI-only disable would be trivial to bypass. Existing `LOGIN_RATE_LIMIT_PER_IP_PER_HOUR` (10/hour) is too coarse for a polite resend UX.
- **Decision:** After a successful (neutral) send, disable send/resend for **5 minutes** with a `Resend in m:ss` countdown on `/login` and `/verify`. Persist until-timestamp in `localStorage` keyed by normalised email. Server: per-email `rate_limit_buckets` limit **1 / `LOGIN_MAGIC_LINK_COOLDOWN_SECONDS`** (default 300) plus the existing hourly IP login bucket. Server action returns `{ ok, email, retryAfterMs }` instead of redirect so the client can write storage then navigate to `/verify`. Keep neutral copy (no email enumeration).
- **Consequences:** Optional env `LOGIN_MAGIC_LINK_COOLDOWN_SECONDS`. Clearing storage does not bypass the per-email server gate. Shared-office IPs still share the hourly IP cap only (not a 5-minute IP lock).

## ADR-036: Platform-admin password login + JWT sessions
- **Date:** 7 Dec 2026
- **Status:** accepted
- **Context:** Platform admins should not depend on magic-link delivery for ops access. Auth.js Credentials requires JWT sessions. Production still had `AUTH_INVITE_ONLY=true`, so Auth.js `signIn` callback blocked magic-link **send** (AccessDenied before Resend) for emails not on the product-user / `PLATFORM_ADMIN_EMAILS` allowlist — `/login` still showed the neutral “check your email” path.
- **Decision:** Keep Resend magic link for creators/agencies. Add Credentials provider `admin-credentials` gated to `PLATFORM_ADMIN_EMAILS` / `ADMIN_EMAILS` **or** existing `users.is_platform_admin`, verified against env `PLATFORM_ADMIN_PASSWORD` (Arsalan sets; empty → form fails closed). Switch Auth.js `session.strategy` to **`jwt`** (adapter still stores Auth.js users). `/login` redirects signed-in users to `/admin`, `/onboarding`, or `/dashboard` (honour safe `next=`). Align Railway `AUTH_INVITE_ONLY=false` with ADR-030. Form placement updated in ADR-037.
- **Consequences:** New optional env `PLATFORM_ADMIN_PASSWORD` (generate with `openssl rand -base64 32`). Creators/agencies stay passwordless. Existing DB sessions are unused going forward (JWT cookies).

## ADR-037: Admin Credentials form only on `/admin`
- **Date:** 7 Dec 2026
- **Status:** accepted
- **Context:** `/login` showed both magic link and a Platform admin email+password block. Creators/agencies should only see magic link; admin credentials belong on the admin surface.
- **Decision:** Remove the admin Credentials UI and copy from `/login`. Unauthenticated `/admin` renders the same email+password form (`PLATFORM_ADMIN_PASSWORD` + allowlist / `is_platform_admin`). After success, enter the admin UI. Signed-in non-admins still **404**. Dashboard and other product routes keep redirecting unauthenticated users to `/login?next=…`.
- **Consequences:** E2E expects no admin form on `/login` and credentials form on `/admin`. Docs / `.env.example` point admin password at `/admin` only.

## ADR-038: Proxy-first HTTP status codes (no soft-200)
- **Date:** 7 Dec 2026
- **Status:** accepted
- **Context:** With Cache Components, page-level `redirect()` / `notFound()` after streaming can leave **HTTP 200** while the UI shows a login redirect or not-found shell. Brands and crawlers must see real 307/404.
- **Decision:** Move auth and public not-found decisions into `proxy.ts` before render: `/dashboard` + `/onboarding` unauthenticated → **307** `/login?next=` (safe same-origin relative path only; onboarding must not send `next=/dashboard`); `/admin` unauthenticated → form **200**; `/admin/*` unauthenticated → **307** `/admin`; signed-in non-admin → styled **404**; demo/public/token/unknown-path misses → styled **404**. Because Cache Components can soft-200 a rewrite to `/_not-found` or a dynamic page (and overwrite demo `Cache-Control` with `s-maxage`), the proxy returns a **terminal HTML 404** matching `app/not-found.tsx` copy (with `noindex` meta + optional demo `X-Robots-Tag`). Page checks remain fallback only. `POST /api/briefs` for `pending_review`/unpublished → **404** `creator_not_found`; approved briefs-off → **403** `briefs_disabled`. Robots meta only via Next `metadata` API (plus demo `X-Robots-Tag` header).
- **Consequences:** E2E/HTTP probes assert status codes with `maxRedirects: 0`. In-page `redirect`/`notFound` stay as defence in depth.

## ADR-039: Hard navigate after admin Credentials (same-URL soft redirect)
- **Date:** 7 Dec 2026
- **Status:** accepted
- **Context:** `/admin` Credentials success called `signIn(..., { redirect: false })` then `redirect(postLoginPath(...))`. `postLoginPath` is usually `/admin` while the form already lives on `/admin`, so the App Router soft same-URL redirect no-ops: the session cookie is set but the login shell stays until a hard refresh. Magic-link completion goes through Auth.js `/api/auth/callback/*` (full document navigation) and is not affected the same way.
- **Decision:** Admin Credentials server action returns `{ ok: true, redirectTo }` instead of `next/navigation` `redirect()`. The client form does `window.location.assign(redirectTo)` so the `/admin` layout remounts with the new session. Keep paper doorway cutout desktop-only on the landing hero (mobile uses the ink wash only) so the mark does not read as a stuck white card.
- **Consequences:** Admin login always does a full page load after success. Magic-link path unchanged. Superseded in part by ADR-040 for the false invalid-credentials flash.

## ADR-040: Do not re-read session after admin Credentials signIn
- **Date:** 7 Dec 2026
- **Status:** accepted
- **Context:** After ADR-039, live `/admin` login still flashed **Invalid email or password** even though the session cookie was set (manual refresh entered admin). The action called `auth()` after `signIn(..., { redirect: false })`. Auth.js `getSession` builds a request from the **incoming** `Cookie` header (`headers().get("cookie")`), not from `cookies().set()` performed in the same server action — so the just-minted JWT was invisible and the action returned `{ ok: false, message: … }` instead of `{ ok: true, redirectTo }`.
- **Decision:** Trust Credentials `authorize()` (allowlist + password). On non-`AuthError` success (and no `?error=` in the returned URL), return `{ ok: true, redirectTo: postLoginPath({ isPlatformAdmin: true, … }) }` without calling `auth()`. Keep the client hard navigate. Show the error alert only when `!ok`.
- **Consequences:** Successful admin login never paints the invalid-credentials message. CI E2E sets fictional `PLATFORM_ADMIN_EMAILS` + `PLATFORM_ADMIN_PASSWORD` and asserts no error flash.


## ADR-041: Gatekeeper failure visibility + current LLM model defaults
- **Date:** 8 Dec 2026
- **Status:** accepted
- **Context:** Live screening always ended in `needs_review` / "Screening unavailable" with no score. Failures (missing keys, retired models, auth errors) were collapsed into a generic string; admins could not see why. Defaults still pinned `gemini-2.0-flash` (retired 1 Jun 2026) and `llama-3.3-70b-versatile` (retired for free/dev 16 Aug 2026).
- **Decision:** Persist structured `screening_runs.error` JSON `{ code, message, at, providers[] }` (no keys/prompts). Log each provider failure with provider/model/HTTP/kind. Admin brief detail shows a short reason (e.g. `Gemini: 401 …; Groq: key absent`). `/admin` overview shows LLM key present/absent + last failure from the same helper as `/api/health/llm`. Boot warns when both keys are empty. Defaults: `gemini-3.5-flash-lite` and `openai/gpt-oss-120b`. Never cache failed screening outcomes.
- **Consequences:** With valid Railway keys + current model ids, briefs get real scores; otherwise admins see the exact reason. Arsalan must set `GEMINI_API_KEY` and/or `GROQ_API_KEY` (and may override `GEMINI_MODEL` / `GROQ_MODEL`).

## ADR-042: Cloudflare R2 profile photo upload (paste-URL fallback)
- **Date:** 8 Dec 2026
- **Status:** accepted
- **Context:** ADR-025 deferred photo object storage; paste URL alone is weak for pilots.
- **Decision:** Optional Cloudflare R2 via S3-compatible signed PUT. Authenticated `POST /api/creators/[id]/photo-upload` returns `{ uploadUrl, publicUrl }` for jpeg/png/webp ≤ ~2MB. Browser may resize/compress with canvas before PUT. Env: `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `R2_PUBLIC_BASE_URL`. When unset → `503 not_configured` and paste-URL field remains. Store the public R2 URL on `creators.photo_url`.
- **Consequences:** Arsalan must create an R2 bucket + API token and set the five Railway vars (plus a public base URL / custom domain) before upload works in production. No secrets committed.

## ADR-043: Gatekeeper structured output + dashboard inbox scope
- **Date:** 8 Dec 2026
- **Status:** accepted
- **Context:** Live providers returned JSON that still failed `screeningResultSchema` (missing `parts` / `checks` objects). Admin LLM status showed "No LLM failures" because `schema_invalid` never hit `recordLlmFailure` and the in-process counter reset on deploy. Re-approving a suspended page left `briefsEnabled=false` (live 403). Platform admin `/dashboard` listed every brief. Literal `//evil.example` still 308-collapsed before proxy.
- **Decision:** Append Zod-derived JSON Schema + compact example to the screening system prompt (`schema-json.ts`). Gemini uses `responseJsonSchema`; Groq uses `json_schema` when the model supports it else `json_object`. One repair retry with validation errors. Record every failure kind including `schema_invalid`. Admin LLM box + `/api/health/llm` merge memory with latest failed `screening_runs`. Approve restores `briefsEnabled=true`. `/dashboard` inbox scopes like "Your pages" (admins use `/admin/briefs`). `/api/health/llm` accepts Bearer `ADMIN_TOKEN` **or** platform-admin session. pnpm patch on Next 16.5.0 so `skipProxyUrlNormalize` also skips the resolve-routes `//` → 308.
- **Consequences:** Fresh briefs should get real scores when keys are valid. Prompt version bumped to `dd-screen-2026-12-08-v2`. Revisit the Next patch when upgrading Next.

## ADR-044: Screening retries, admin rescreen, website TLS-safe fetch
- **Date:** 8 Dec 2026
- **Status:** accepted
- **Context:** First auto-screen often failed (Gemini 503 high demand; Groq 400 `failed_generation` on `json_schema` for `openai/gpt-oss-120b`) while manual Rescreen worked. Admin Rescreen called the owner-scoped dashboard route (404 on others' briefs). `/api/health/llm` 5s probes overwrote last screening failure. IP-pinned website fetches broke HTTPS/SNI (`website_unreachable` for reachable brands). Unowned `/dashboard/briefs/[id]` soft-200ed via page `notFound()`.
- **Decision:** Gemini transient 503/429/timeout → ~2 retries at 1s and 3s before Groq. Default Groq `json_object` + schema-in-prompt for gpt-oss; keep `json_schema→json_object` fallback on HTTP 400; log truncated `failed_generation`. On submit, if all providers fail → deferred auto-rescreen after 1–2 min (max 2 attempts) inside `after()`. `SCREENING_PROMPT_VERSION` default `dd-screen-2026-12-08-v2`. Add `POST /api/admin/briefs/[id]/rescreen` (audit `admin_rescreen`). Health probes use `recordFailures: false`; admin status shows last success beside last failure. Website check: DNS allowlist every hop, hostname fetch (no IP pin), browser-like UA, HEAD then GET, log machine reason. Proxy hard-404 for unowned dashboard brief IDs.
- **Consequences:** Fresh briefs should score without manual Rescreen when keys are valid. Railway should set `SCREENING_PROMPT_VERSION=dd-screen-2026-12-08-v2` if still pinned to v1.

## ADR-045: Pre-launch polish (example page, currency, LLM success history)
- **Date:** 10 Dec 2026
- **Status:** accepted
- **Context:** `/@alexsample` still showed seed-y copy; mobile sticky CTA overlapped packages; budget bands omitted currency; admin "Last success" reset on every deploy; README mixed product pitch with Railway env tables and CreatorOps merge language.
- **Decision:** Polished fictional `@alexsample` content shared by seeds + data statements in migration `0002_*` (also adds `creators.currency` default `AUD`). Brief form labels use `budgetRangesForCurrency(page.currency)`. Admin LLM status merges last success from successful `screening_runs` (like failures) and marks older failures as resolved. README is product-facing; env table lives in `docs/RAILWAY_DEPLOY.md`.
- **Consequences:** Railway `preDeployCommand` migrate updates production `@alexsample` without re-running seeds. Re-seed with `pnpm db:seed:alexsample` remains an optional upsert path.

## ADR-046: Currency migrate outage — safe 0002/0003 + public-path guards
- **Date:** 10 Dec 2026
- **Status:** accepted
- **Context:** After #34 (`a8f3ecf`), every public creator page and brief form crashed with React #441 (`column "currency" does not exist`). `POST /api/briefs` returned `503 screening_unavailable`. Deploy `2ea71a90-…` of `a8f3ecf` succeeded but never ran migrate: Railway `web` service instance had `preDeployCommand: null` despite `railway.toml` mapping, so migration `0002_*` never applied while app code selected `creators.currency`.
- **Decision:** (1) Split schema vs data: `0002_*` is idempotent `ADD COLUMN IF NOT EXISTS "currency"` only; `@alexsample` content UPDATEs live in `0003_alexsample_polish` (idempotent `WHERE handle = 'alexsample'`). (2) `loadCreatorPageSourceByHandle` / `getBriefEligibilityByHandle` map missing-column errors to `unavailable` (log IDs only); public pages show a friendly notice instead of throwing; brief API returns clean 503. (3) `GET /api/health` fails 503 when `creators.currency` is absent. (4) Set `preDeployCommand = ["pnpm db:migrate"]` on the Railway `web` service instance (not only CaC) so the next deploy actually migrates; keep `railway.toml` in sync.
- **Consequences:** Schema lag no longer takes down public pages with React digests. Ops can detect lag via `/api/health`. Hotfix for this outage: `railway ssh --service web -- pnpm db:migrate`.

## ADR-047: Idempotent @alexsample past brands + email provider error codes
- **Date:** 10 Dec 2026
- **Status:** accepted
- **Context:** After #35 / `0003_alexsample_polish`, `/@alexsample` showed **Harbour Swim Co** twice. The polish migration used `UPDATE … WHERE sort_order = N OR name = '…'`, which matched multiple rows and renamed them to the same brand; upsert matched by name-or-sort and could not heal duplicates. Separately, transactional E2/E3 for smoke brief `8931ec1a-…` landed as `outbound_emails.status = failed` with no stored reason — Resend rejects reserved domains like `@example.com` with **422** `validation_error`, and the ledger only stored `failed`.
- **Decision:** (1) Migration `0004_past_brands_email_error` deletes all `@alexsample` `past_brands` then inserts the canonical list (`Harbour Swim Co`, `North Shore Studio`); `upsertAlexsampleCreator` uses the same delete-then-insert. Leave `0003` unchanged (already applied). (2) Add `outbound_emails.provider_error_code` (machine string from the mailer, truncated; never a recipient address). Persist it on every failed send path; show it on `/admin/emails` for failed rows. Document that Resend smoke must use `delivered@resend.dev` or a controlled inbox, not `@example.com`.
- **Consequences:** Re-running migrate/seed leaves the same two past brands. Failed ledger rows are diagnosable without PII. Prod needs `pnpm db:migrate` (preDeploy or SSH) after merge.
