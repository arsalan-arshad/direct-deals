# Direct Deals

**Brands send deal requests straight to creators. Gatekeeper screens every brief. Agencies approve.**

Working name: **Direct Deals** · Planned domain: **https://deals.arsalandev.studio** · Owner: **Arsalan**

> **Status:** Phase 0 scaffold live (5 Dec 2026). Next.js App Router boots with a branded home page and `/api/health`. Docs, schema drafts and seed plans remain the source of truth for product work.

## What it is (30 seconds)

1. A creator has a public **brand page** at `deals.arsalandev.studio/@handle`: bio, what to book them for, manually entered follower numbers with a "last updated" date, past brands, packages, and a "no-go" list (for example alcohol, gambling, crypto).
2. A **brand** (no login) opens the page and clicks **Send a brief**: brand name, website, contact, package, campaign dates, budget range, product link.
3. **Gatekeeper**, Arsalan's open-source AI front door, screens the brief: is the brand real, does the budget fit the package, does it hit a no-go category? It may ask the brand 1–2 clarifying questions. It outputs a score (0–100) and a one-line summary.
4. The creator and, if there is one, their **agency** see the brief in a dashboard and **Accept** or **Decline**. Accept shares contact details by email; Decline sends a polite automatic email.

It launches as its own small app, like **NextPart**, and later merges into **CreatorOps** as its brand-deals module. It is **agency-first**: the creator owns the page, but agencies (for example Atarimae, Tiddle, MVE, Outloud) can manage many creators and give final approval.

## Start here (for AI agents)

1. Read [AGENTS.md](AGENTS.md) fully. It has the stack, folder map, conventions and hard rules.
2. Read [docs/PRODUCT.md](docs/PRODUCT.md) and [docs/MVP_SCOPE.md](docs/MVP_SCOPE.md).
3. Pick the next unchecked item in [docs/TASKS.md](docs/TASKS.md). Ready-made prompts per phase are in [prompts/](prompts/README.md).
4. Before touching demo or seed data, read [docs/DEMO_PAGES.md](docs/DEMO_PAGES.md).

## Folder map

```text
direct-deals/
├── README.md                  ← you are here
├── AGENTS.md                  ← main instructions for AI agents
├── .env.example               ← all env vars, no real values
├── .gitignore
├── .cursor/rules/             ← Cursor rules (*.mdc)
│   ├── project-core.mdc       ← always on: product, stack, hard rules
│   ├── nextjs-frontend.mdc
│   ├── database.mdc
│   ├── gatekeeper-ai.mdc
│   ├── emails.mdc
│   ├── security-privacy.mdc
│   └── testing.mdc
├── docs/
│   ├── PRODUCT.md             ← problem, users, features, positioning
│   ├── MVP_SCOPE.md           ← in / out of MVP, 2-week plan
│   ├── USER_ROLES_AND_FLOWS.md← roles, permissions, mermaid flows
│   ├── SCREENS.md             ← wireframe descriptions per screen
│   ├── DATA_MODEL.md          ← tables, columns, enums, mermaid ER
│   ├── GATEKEEPER_SCREENING.md← module boundary, draft prompts, rubric, JSON schema
│   ├── API_ROUTES.md          ← routes, payloads, auth, errors
│   ├── EMAILS.md              ← email list and templates
│   ├── ROADMAP.md             ← later phases (after MVP)
│   ├── DEMO_PAGES.md          ← demo/mockup feature + "Book Erin" rules
│   ├── DECISIONS.md           ← ADR-style decision log
│   └── TASKS.md               ← tick-off build checklist
├── context/
│   ├── creator-research.md    ← research notes behind the idea (Erin + patterns)
│   ├── glossary.md
│   └── about-arsalan.md
├── assets/                    ← SVG sources + tokens (edit these)
│   ├── README.md
│   ├── logo-mark.svg, logo.svg, banner.svg, og-template.svg
│   ├── github-social.svg, social-*.svg  ← LinkedIn + GitHub previews
│   └── tokens.css             ← colour + typography tokens
├── prompts/                   ← copy-paste Cursor prompts, one per build phase
├── src/db/schema/             ← Drizzle schema draft matching DATA_MODEL.md
├── src/db/seed/               ← seed plan (generic + "Book Erin" demo)
├── src/modules/               ← empty module folders (domain logic, no branding)
├── app/                       ← Next.js App Router (home + /api/health)
│   └── favicon.ico, icon.svg, apple-icon.png, opengraph-image.png, twitter-image.png
├── components/ui/             ← shadcn/ui primitives
├── public/                    ← deployable static files
│   ├── brand/                 ← logo + banner + social post copies
│   ├── icons/                 ← 32 / 192 / 512 PNG icons
│   ├── favicon.ico, icon.svg, apple-icon.png
│   ├── og.png, twitter-image.png
│   └── github-social.png      ← upload in GitHub Settings → Social preview
└── scripts/generate-brand-assets.mjs  ← `pnpm assets:generate`
```

## Brand assets

Placeholder brand mark (ink `#1F2A44`, accent `#E8743B`, paper `#F6F4EF`). Final name and look land after pilots. Full notes: [assets/README.md](assets/README.md).

<p align="center">
  <img src="public/brand/logo.png" alt="Direct Deals logo" width="280" />
</p>

<p align="center">
  <img src="public/og.png" alt="Direct Deals Open Graph / social share card" width="640" />
</p>

| Where | What lives there |
|---|---|
| `assets/` | **Source** SVGs (`logo-mark.svg`, `logo.svg`, `banner.svg`, `og-template.svg`, `github-social.svg`, `social-*.svg`) and `tokens.css`. Edit here. |
| `public/brand/` | Deployable logo + banner copies (`logo.svg` / `.png`, `logo-mark.svg`, `banner.svg` / `.png` / `.webp`). |
| `public/brand/social/` | LinkedIn / feed posts: `linkedin-1200x627`, `square-1080`, `square-gatekeeper-1080` (SVG + PNG). |
| `public/` | Favicon, `icon.svg`, `apple-icon.png`, `og.png`, `twitter-image.png`, `github-social.png`, plus `public/icons/icon-{32,192,512}.png`. |
| `app/` | App Router metadata icons: `favicon.ico`, `icon.svg`, `apple-icon.png`, `opengraph-image.png`, `twitter-image.png` (wired in `app/layout.tsx`). |

Regenerate rasters and copies from the SVGs:

```bash
pnpm assets:generate
```

**GitHub social preview:** GitHub does not pick up `og.png` from the repo automatically. After merge, open **Settings → General → Social preview**, upload [`public/github-social.png`](public/github-social.png) (1280×640). Site Open Graph stays on `public/og.png` / `app/opengraph-image.png` (1200×630) for the deployed app.

## Stack (same as NextPart and Gatekeeper)

| Layer | Choice |
|---|---|
| App | Next.js (App Router) + TypeScript |
| UI | Tailwind CSS + shadcn/ui |
| Database | PostgreSQL on Railway |
| ORM | Drizzle ORM + drizzle-kit |
| Auth | Auth.js v5, email magic links (creators and agencies only; brands never log in) |
| Email | Resend |
| AI screening | Gatekeeper approach: Gemini Flash → Groq failover behind a swappable `llm.ts` |
| Hosting | Railway |
| Analytics | PostHog (optional; pageviews via `instrumentation-client.ts`) |
| Tooling | pnpm, Node 22 LTS, Vitest, Playwright |

## Non-negotiables

- **Demo pages are private.** The "Book Erin" demo is a private, `noindex` link, labelled **"Unofficial mockup"**, with the brief form **disabled** until Erin consents.
- **Public info only in seed data.** Unconfirmed numbers are shown as **"not visible"**. Never guess.
- **No PII leakage.** Brand contact details are shared only after an Accept, and never appear in logs, analytics or AI prompts beyond what screening needs.
- **No business-model content** in this repo. This kit is about building the product.
