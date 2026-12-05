# Prompt 01: Scaffold

```text
Read AGENTS.md fully, then README.md and docs/MVP_SCOPE.md.

Task: scaffold the Direct Deals app in this repo (Phase 0 in docs/TASKS.md).

Requirements:
- Next.js (latest stable, App Router) + TypeScript strict, pnpm, Node 22 (.nvmrc).
- Tailwind CSS + shadcn/ui. Import assets/tokens.css into globals.css.
- ESLint + Prettier.
- Zod env validation in src/server/env.ts based on .env.example.
- GET /api/health returning { ok: true }.
- Vitest + Playwright setup.
- CI workflow (GitHub Actions): install, lint, typecheck, test, build.
- Keep the existing docs/, context/, assets/, prompts/, .cursor/ folders untouched except to tick tasks.
- Update the "Commands" section of AGENTS.md with the real scripts.

Do not deploy. Do not add monetization or pricing features. When done, tick Phase 0 items in docs/TASKS.md and summarise.
```
