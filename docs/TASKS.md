# Build tasks (checklist)

Tick items as they are done (`[x]`). Work top to bottom unless blocked. Each phase has a matching prompt in [`prompts/`](../prompts/README.md). Follow the definition of done in [MVP_SCOPE.md](MVP_SCOPE.md) §4.

## Phase 0: Scaffold

- [x] Init Next.js (App Router, TypeScript strict), pnpm, Node 22 (`.nvmrc`)
- [x] Tailwind CSS + shadcn/ui; import tokens from `assets/tokens.css`
- [x] ESLint + Prettier
- [x] Env validation with Zod in `src/server/env.ts` (from `.env.example`)
- [x] `GET /api/health`
- [x] Vitest setup; Playwright setup
- [x] CI workflow: install, lint, typecheck, test, build
- [x] Fill in the commands section in `AGENTS.md`

## Phase 1: Database

- [x] Drizzle + drizzle-kit config
- [x] Implement schema from `src/db/schema/` draft (enums, tables, indexes)
- [x] Auth.js adapter tables
- [x] Check constraint: demo pages cannot have briefs enabled
- [x] Partial unique index: one active agency per creator
- [x] Generate and apply migrations locally
- [x] Seed script: generic fictional creators + no-go category list + "Book Erin" demo (see `src/db/seed/README.md`)
- [x] Tests: handle validation, reserved handles
- [x] Document Railway migrate (`docs/RAILWAY_MIGRATE.md`); `preDeployCommand` runs `pnpm db:migrate` (no production seed)

## Phase 2: Public creator page

- [x] Proxy rewrite `/@handle` → internal route (Next.js 16 `proxy.ts`; visibility-gated 404)
- [x] Page sections: header, bio, book-me-for, stats + "Last updated", past brands, packages, no-go list, "Managed by" badge, Send a brief CTA
- [x] "Not visible" state for stats
- [x] Hide empty sections
- [x] 404 for unknown/draft/demo handles on public route
- [x] `unlisted` pages get noindex
- [x] Mobile sticky CTA
- [x] Brief CTA links to `/@handle/brief` stub (full form in Phase 4)

## Phase 3: Demo/mockup pages

- [x] `/demo/[slug]?t=token` route with timing-safe token check
- [x] noindex meta + `X-Robots-Tag` header + `Cache-Control: private, no-store`
- [x] `robots.txt` disallow `/demo/`; exclude from sitemap
- [x] "Unofficial mockup" banner
- [x] Disabled Send a brief (UI) and server-side rejection
- [x] Admin: rotate demo token; record consent
- [x] "Book Erin" demo renders from seed with public info only
- [x] Tests: invalid token → 404; demo cannot receive briefs

## Phase 4: Brand brief form

- [x] Form UI (S4) with Zod validation
- [x] Package pre-select from public page
- [x] Configurable budget range labels
- [x] Consent checkbox
- [x] `POST /api/briefs`: honeypot, rate limit, demo/briefs-disabled check
- [x] Status token generation (hashed storage)
- [x] Confirmation screen (S5) + brand status page (S7)
- [x] Email E2 "under review"

## Phase 5: Gatekeeper screening

- [x] Module skeleton `src/modules/gatekeeper/` (no Next.js imports)
- [x] Deterministic checks: website reachable/parked (SSRF-safe), email domain match, free-mail, no-go keywords, budget fit
- [x] LLM provider wrapper (Gemini → Groq failover, JSON mode, 8s timeout)
- [x] System prompt v1 + user template + correction message
- [x] Zod output schema + band/parts consistency checks
- [x] Post-checks: no-go cap, spam rules, clamp
- [x] Store `screening_runs`; update `latest_score`, `latest_summary`, `screening_state`
- [x] Clarifying questions: store ≤ 2, email E3, `/clarify/[token]` page, one re-screen
- [x] Fallback to `needs_review`
- [x] Eval fixtures (≥ 15 fictional cases) + eval script
- [x] Tests for deterministic checks, schema validation, post-checks

## Phase 6: Auth

- [x] Auth.js v5 + Drizzle adapter + Resend magic link (E1)
- [x] Platform-admin Credentials login (`PLATFORM_ADMIN_PASSWORD`) on `/admin` only; `/login` magic-link only; `/login` redirect when already signed in (ADR-036 / ADR-037)
- [x] Invite-only sign-in for pilots
- [x] Session helpers; role resolution (creator owner, agency member/admin, platform admin)
- [x] Protect `/dashboard/**`

## Phase 6b: Self sign-up + onboarding

- [x] Open `/login`: any email may request a magic link (`AUTH_INVITE_ONLY=false` default)
- [x] Neutral verify copy (no email enumeration): "If this email can sign in, we sent a link."
- [x] Magic-link send/resend 5-minute cooldown (UI countdown + per-email server bucket; keep IP hourly limit)
- [x] `/onboarding`: choose Creator or Agency
- [x] Creator: handle (unique + reserved), display name, bio, niche, links/stats, packages, no-go; ownership code `DD-XXXX`
- [x] Agency: name, website, optional roster invites by handle (creator accepts)
- [x] New pages `visibility = pending_review` (404 + noindex until admin approves); owner banner
- [x] Keep agency email invites; seed scripts local/dev only
- [x] Migration `0001_self_signup_onboarding` (`pending_review`, ownership fields, `users.disabled_at`)

## Phase 6c: Admin panel

- [x] `/admin` session role gate (platform admin / ADMIN_EMAILS); unauthenticated → admin Credentials form; non-admins → 404
- [x] Overview counts; Pages moderate (approve/reject/suspend/unpublish/verify); Users & agencies; Briefs; Demos create/rotate/consent/disable; Email log; Audit log
- [x] Admin APIs: session-based; optional `ADMIN_TOKEN` bearer for scripts
- [x] Page approved / rejected email templates (wired on moderate)

## Phase 6d: Security / bug fixes

- [x] `request-ip`: CF-Connecting-IP else last X-Forwarded-For hop (ignore spoofed leftmost)
- [x] Atomic rate-limit counters; brief IP 5/hour; per-creator ~20/day; login IP limit + per-email magic-link 5-min cooldown; outbound email recipient/day cap
- [x] Thanks/under-review email only after validation + rate limits
- [x] No-go: word-boundary match; drop over-broad keywords; default skip free-text message
- [x] Website SSRF: manual ≤3 redirects; re-resolve + block private IPs every hop; HEAD→GET; browser-like UA (hostname fetch for TLS)
- [x] LLM privacy: strip emails/phones; document exact payload; `LLM_PROVIDER_PAID` flag + TODO
- [x] `POST /api/dashboard/briefs/[id]/rescreen` + Rescreen button for `needs_review`
- [x] `POST /api/admin/briefs/[id]/rescreen` (platform admin, audit-logged) + Gemini retry / Groq json_object / auto-rescreen
- [x] Demo `?t=` → httpOnly cookie + redirect to clean URL

## Phase 6e: Pages, SEO, 404s

- [x] `/privacy` and `/terms` (plain English); linked from home footer, login, brief consent, email footers
- [x] Styled `not-found`; remove default root robots that duplicated index+noindex
- [x] `/dashboard` unauthenticated → 307 `/login?next=…`; `/admin` unauthenticated → Credentials form on `/admin`
- [x] Proxy-first status codes (ADR-038): styled 404 rewrite, onboarding `next=`, admin nested 307, briefs pending → 404 `creator_not_found`
- [x] Home CTAs: example `/@alexsample`, creators `/login`
- [x] `@alexsample` example banner + noindex; sitemap = live approved only (never pending/demo/example)
- [x] HSTS `max-age=31536000; includeSubDomains`

## Phase 6f: Emails / cron

- [x] Weekly E9 via `POST /api/cron/stats-reminders` + `CRON_SECRET` (Railway cron)
- [x] Welcome email after first sign-up; page approved / rejected (admin moderate)

## Phase 6g: Cleanup

- [x] README: product, live URL, stack, local setup, env vars, roles, admin
- [x] Delete merged remote `cursor/*` branches only (leave unmerged)
- [x] Brief honeypot: hidden, neutral `company` name, `aria-hidden` + `inert`

## Phase 7: Dashboard and decisions

- [x] Briefs list (S9): filters status/creator, score chip, screening-state badges
- [x] Brief detail (S10): brief, Gatekeeper panel, clarifications, internal note
- [x] Contact details hidden until accepted
- [x] Accept / Decline with confirmation; approval_mode enforcement
- [x] Emails E4/E5 new brief, E6/E7 intro on accept, E8 polite decline
- [x] Idempotent email ledger
- [x] Audit events for decisions
- [x] Tests: permissions, decision idempotency, email idempotency

## Phase 8: Page editor and stats reminder

- [x] Editor tabs (S11): profile, stats, past brands, packages, no-go, settings
- [x] Package display toggle: "starting from" value / "Request a quote"
- [x] "Not visible" checkbox per platform stat
- [x] Stats banner when > `STATS_STALE_AFTER_DAYS` (default 30)
- [x] Optional weekly stats reminder email (E9) — admin trigger + `POST /api/cron/stats-reminders`
- [x] Photo = URL field (object storage deferred; confirm with Arsalan later)

## Phase 9: Agency mode

- [x] Agency + members + roles
- [x] Roster: invite/link creators, creator accepts
- [x] Agency overview (S12)
- [x] Agency inbox across roster
- [x] Approval setting per creator (creator / agency / either)
- [x] "Managed by {Agency}" badge
- [x] Tests: agency permissions

## Phase 10: Hardening and deploy prep

- [x] E2E: public page → brief → screening → dashboard → accept/decline
- [x] E2E: demo page private + noindex + disabled form
- [x] Accessibility pass (labels, contrast, keyboard)
- [x] Privacy review: logs, emails, AI prompts (no unnecessary PII) — [PRIVACY_REVIEW.md](PRIVACY_REVIEW.md)
- [x] Resend webhook for bounces/complaints (`POST /api/webhooks/resend`)
- [x] Security headers (CSP, frame-ancestors, referrer-policy)
- [x] Railway config + deploy notes (deploy only when Arsalan asks) — [RAILWAY_DEPLOY.md](RAILWAY_DEPLOY.md)


## After MVP

- [ ] Finish private "Book Erin" demo content review
- [ ] Prepare pilot onboarding for 2–3 creators or one agency (sharing links only with Arsalan's approval)
