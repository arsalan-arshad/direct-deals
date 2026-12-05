# Prompt 02: Database

```text
Read AGENTS.md, docs/DATA_MODEL.md, src/db/README.md and src/db/seed/README.md.

Task: implement the database layer (Phase 1 in docs/TASKS.md).

Requirements:
- Drizzle ORM + drizzle-kit. Start from the draft in src/db/schema/ and finish it.
- Include Auth.js adapter tables separate from product users.
- Keep the demo check constraint (demo_private => briefs_enabled = false) and one-active-agency-per-creator partial unique index.
- Generate migrations; apply to local Postgres.
- Seed: shared no-go categories, fictional dev data, and the private "Book Erin" demo exactly as described in src/db/seed/README.md (stats "Not visible", no past brands, briefs disabled).
- Tests for handle validation and reserved handles.

Never seed guessed numbers or private contact details. Tick Phase 1 in docs/TASKS.md and summarise.
```
