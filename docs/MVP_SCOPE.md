# MVP scope and 2-week plan

## 1. In scope

| # | Feature | Must-have details |
|---|---|---|
| 1 | **Public creator page** `/@handle` | Photo, bio, "Book me for", platform stats (manual) + "Last updated", past brands, packages (display: "starting from" value **or** "Request a quote"), no-go categories, "Managed by {Agency}" badge, **Send a brief** CTA. Mobile-first. |
| 2 | **Brand brief form** | Brand name, website, contact name, contact email, package, campaign dates, budget range, product link, short message. Honeypot + rate limit. |
| 3 | **Gatekeeper screening** | Deterministic checks + LLM screening. Output: score 0–100, recommendation, one-line summary, checks, 0–2 clarifying questions. JSON validated with Zod. |
| 4 | **Clarifying questions** | If Gatekeeper asks, the brand gets an email with a secure link to answer. After answers, screening re-runs once. |
| 5 | **Transactional emails** | Brand: under review, clarifying questions, accepted (contacts shared), declined. Creator/agency: new brief, stats reminder. Auth: magic link. |
| 6 | **Auth** | Auth.js magic links for creators and agency members. Brands never log in. |
| 7 | **Dashboard** | Briefs list with filters (status, creator), brief detail, Accept / Decline with confirmation. |
| 8 | **Page editor** | Bio, photo, stats, past brands, packages, no-go list. "Update your stats" banner when > 30 days old. |
| 9 | **Agency mode** | Agency with team members, roster of creators, agency inbox, approval setting (who has final say), "Managed by" badge. |
| 10 | **Demo/mockup pages** | Private token link, noindex, "Unofficial mockup" banner, form disabled server-side. First demo: "Book Erin". |

## 2. Out of scope for MVP (later roadmap)

- Live Instagram/TikTok/YouTube stats via official APIs (Meta app review needed; creator must connect their professional account).
- Contracts, e-signature.
- Payments, deposits, escrow.
- Deliverables tracking and approvals.
- Campaign result reports.
- Brand-side creator search / marketplace.
- Calendar / availability.
- Custom domains per creator.
- Multi-language UI.

See [ROADMAP.md](ROADMAP.md).

## 3. Two-week plan

### Week 1: public page, brief form, Gatekeeper screening

| Day | Work |
|---|---|
| 1 | Scaffold Next.js + TS + Tailwind + shadcn/ui, Drizzle, env validation, health route, CI (lint, typecheck, test). |
| 2 | Database schema + migrations (all MVP tables). Seed: generic creators + "Book Erin" demo. |
| 3 | Public creator page `/@handle` (all sections, empty/unknown states, "not visible" handling). |
| 4 | Demo/mockup access: token link, noindex headers, banner, form disabled. |
| 5 | Brand brief form + submit route (validation, honeypot, rate limit) + "under review" email. |
| 6 | Gatekeeper module: deterministic checks, LLM provider wrapper, prompt v1, Zod output validation, fallback. |
| 7 | Wire screening to submit; clarifying-questions flow; eval set of sample briefs. |

### Week 2: dashboard, emails, agency mode

| Day | Work |
|---|---|
| 8 | Auth.js magic links; creator onboarding (claim/create page). |
| 9 | Dashboard briefs list + detail. |
| 10 | Accept / Decline + intro email + polite decline email; audit log. |
| 11 | Page editor + stats "last updated" + 30-day reminder banner. |
| 12 | Agency mode: agency, members, roster, agency inbox, approver setting, "Managed by" badge. |
| 13 | E2E tests, accessibility pass, privacy review (logs, emails, demo pages). |
| 14 | Deploy to Railway at `deals.arsalandev.studio` (only when Arsalan asks); polish "Book Erin" demo. |

### After the 2 weeks

1. **Demo:** finish the private "Book Erin" demo from public data.
2. **Pilots:** 2–3 creators or one agency try it (only with their agreement; sharing any link is Arsalan's decision).

## 4. Definition of done (per task)

- Works on mobile (390px) and desktop.
- TypeScript strict passes, lint passes, relevant tests written and passing.
- Zod validation at inputs and on LLM output.
- Authorisation checked server-side.
- Demo/noindex/consent rules respected.
- No PII in logs.
- Docs updated if behaviour changed.
