# Direct Deals

**Brands send deal briefs straight to creators. Gatekeeper screens every brief. Creators and agencies decide.**

- **Live:** [https://deals.arsalandev.studio](https://deals.arsalandev.studio)
- **Example page:** [https://deals.arsalandev.studio/@alexsample](https://deals.arsalandev.studio/@alexsample) (fictional)
- **Repo:** [github.com/arsalan-arshad/direct-deals](https://github.com/arsalan-arshad/direct-deals) (MIT)
- **Owner:** Arsalan

## What it is

1. Creators (or agencies) sign in with a magic link, complete onboarding, and get a page at `/@handle` (starts as **pending review** until a platform admin approves).
2. Brands (no login) open the public page and **Send a brief**.
3. **Gatekeeper** screens the brief (deterministic checks + LLM). Humans still Accept or Decline.
4. Accept shares contacts by email; Decline sends a polite auto-email.

Separate launch now; later merges into **CreatorOps** as the brand-deals module. Domain logic lives in `src/modules/*` (no Next.js imports, no Direct Deals branding).

## Roles

| Role | Login | Notes |
|---|---|---|
| **Brand** | No | Public pages, brief form, clarify/status token links |
| **Creator** | Magic link | Own page editor, briefs inbox, Accept/Decline |
| **Agency** | Magic link | Roster, shared inbox, optional final approval |
| **Platform admin** | Email + password on `/admin` (+ allowlist) | `/admin` moderation (404 for signed-in non-admins) |

Admins are emails in `PLATFORM_ADMIN_EMAILS` (alias `ADMIN_EMAILS`). Optional `ADMIN_TOKEN` bearer for scripts.

## Stack

| Layer | Choice |
|---|---|
| App | Next.js App Router + TypeScript strict |
| UI | Tailwind CSS + shadcn/ui |
| DB | PostgreSQL on Railway · Drizzle ORM |
| Auth | Auth.js v5 magic links (creators/agencies) |
| Email | Resend (console mailer when key empty) |
| AI | Gemini Flash → Groq failover |
| Tests | Vitest + Playwright |
| Tooling | pnpm, Node 22 |

## Local setup

```bash
pnpm install
cp .env.example .env.local   # fill DATABASE_URL; leave secrets empty in CI
pnpm db:migrate
pnpm db:seed                 # local/dev only — never run official-looking seeds in prod
pnpm dev                     # http://localhost:3000
```

Useful: `pnpm lint` · `pnpm typecheck` · `pnpm test` · `pnpm test:e2e` · `pnpm build`

## Env vars (Railway)

See `.env.example` for the full list. Notable:

| Var | Purpose |
|---|---|
| `DATABASE_URL` | Postgres |
| `AUTH_SECRET` / `AUTH_URL` | Auth.js (fail closed if missing) |
| `AUTH_INVITE_ONLY` | Default `false` (open self sign-up) |
| `PLATFORM_ADMIN_EMAILS` / `ADMIN_EMAILS` | Platform admins |
| `PLATFORM_ADMIN_PASSWORD` | Admin Credentials on `/admin` only (Arsalan sets) |
| `ADMIN_TOKEN` | Optional bearer for admin/script APIs |
| `RESEND_API_KEY` / `EMAIL_FROM` | Real email; empty → console |
| `RESEND_WEBHOOK_SECRET` | Bounce/complaint suppressions |
| `GEMINI_*` / `GROQ_*` | Screening LLM |
| `HASH_PEPPER` | Rate-limit / email hashes |
| `BRIEF_RATE_LIMIT_PER_IP` | Prod: `5` per hour |
| `BRIEF_RATE_LIMIT_PER_CREATOR_PER_DAY` | Default `20` |
| `LLM_PROVIDER_PAID` | Set `true` only after confirming no-training |
| `CRON_SECRET` | Bearer for `POST /api/cron/stats-reminders` (Railway cron `0 9 * * 1` UTC; see [docs/RAILWAY_DEPLOY.md](docs/RAILWAY_DEPLOY.md)) |

Migrations: `pnpm db:migrate` (also Railway `preDeployCommand`). Docs: [docs/RAILWAY_MIGRATE.md](docs/RAILWAY_MIGRATE.md), [docs/RAILWAY_DEPLOY.md](docs/RAILWAY_DEPLOY.md).

## Admin

`/admin` — unauthenticated visitors see email+password sign-in; after success: overview, pages (approve/reject/suspend), users, briefs, demos, email log, audit. Signed-in non-admins get **404**. Creators/agencies use magic link on `/login` only.

## Docs for agents

1. [AGENTS.md](AGENTS.md) — stack, conventions, hard rules  
2. [docs/TASKS.md](docs/TASKS.md) — checklist  
3. [docs/API_ROUTES.md](docs/API_ROUTES.md) · [docs/DATA_MODEL.md](docs/DATA_MODEL.md) · [docs/EMAILS.md](docs/EMAILS.md) · [docs/DEMO_PAGES.md](docs/DEMO_PAGES.md)

## Non-negotiables

- Demo pages stay private (`noindex`, token cookie, briefs disabled).
- Seed only public/fictional info; unconfirmed stats → **Not visible**.
- No PII in logs; brand contacts only after Accept.
- Gatekeeper advises; humans decide.
- Never invent secrets, send real outreach, or push straight to `main`.
