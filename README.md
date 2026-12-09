# Direct Deals

**Brands send deal briefs straight to creators. Gatekeeper screens every brief. Creators and agencies decide.**

- **Live:** [https://deals.arsalandev.studio](https://deals.arsalandev.studio)
- **Example page:** [https://deals.arsalandev.studio/@alexsample](https://deals.arsalandev.studio/@alexsample) (fictional)
- **Repo:** [github.com/arsalan-arshad/direct-deals](https://github.com/arsalan-arshad/direct-deals) (MIT)
- **Owner:** Arsalan

## What it is

Direct Deals gives every creator (or their agency) a public page at `/@handle`. Brands open that page, pick a package, and send a brief — no brand login. **Gatekeeper** screens the brief (deterministic checks + LLM). The creator or agency Accepts or Declines; Accept shares contacts by email.

Part of a larger creator-tools roadmap. Domain logic lives in `src/modules/*` (no Next.js imports, no Direct Deals branding) so it can move cleanly later.

## How it works

1. Creators (or agencies) sign in with a magic link, complete onboarding, and get a page at `/@handle` (starts as **pending review** until a platform admin approves).
2. Brands (no login) open the public page and **Send a brief**.
3. Gatekeeper screens; humans still Accept or Decline.
4. Accept shares contacts by email; Decline sends a polite auto-email.

Try the fictional example: [/@alexsample](https://deals.arsalandev.studio/@alexsample).

## Roles

| Role | Login | Notes |
|---|---|---|
| **Brand** | No | Public pages, brief form, clarify/status token links |
| **Creator** | Magic link | Own page editor, briefs inbox, Accept/Decline |
| **Agency** | Magic link | Roster, shared inbox, optional final approval |
| **Platform admin** | Email + password on `/admin` (+ allowlist) | `/admin` moderation (404 for signed-in non-admins) |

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

Env vars for Railway and production: [docs/RAILWAY_DEPLOY.md](docs/RAILWAY_DEPLOY.md) (full list also in [`.env.example`](.env.example)). Migrations: [docs/RAILWAY_MIGRATE.md](docs/RAILWAY_MIGRATE.md).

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

## License

MIT — see [LICENSE](LICENSE).
