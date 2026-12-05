# Database (Drizzle draft)

ORM: **Drizzle ORM** + drizzle-kit (see `docs/DECISIONS.md` ADR-006). Source of truth for tables: [`docs/DATA_MODEL.md`](../../docs/DATA_MODEL.md).

## Schema draft

| File | Contents |
|---|---|
| `schema/enums.ts` | All Postgres enums |
| `schema/auth.ts` | Auth.js adapter tables (`user`, `account`, `session`, `verificationToken`) |
| `schema/users-agencies-creators.ts` | `users`, `agencies`, `agency_members`, `creators`, `agency_creators` (+ demo/consent fields, demo check constraint, one-active-agency index) |
| `schema/creator-content.ts` | `creator_stats`, `past_brands`, `packages`, `no_go_categories`, `creator_no_go_categories` |
| `schema/briefs.ts` | `briefs`, `screening_runs`, `brief_clarifications` |
| `schema/system.ts` | `outbound_emails`, `email_suppressions`, `rate_limit_buckets`, `audit_events` |
| `schema/index.ts` | Barrel export |

The draft type-checks against `drizzle-orm` (strict). It is **not** wired to a database yet. During Phase 1 of [`docs/TASKS.md`](../../docs/TASKS.md):

1. Install `drizzle-orm`, `drizzle-kit`, `postgres` (or `pg`).
2. Add `drizzle.config.ts` pointing to `src/db/schema/index.ts` and `DATABASE_URL`.
3. `pnpm db:generate` → review SQL → `pnpm db:migrate`.
4. Add seed from [`seed/README.md`](seed/README.md).

## Notes

- `creators.handle`: enforce `^[a-z0-9._]{2,30}$` and the reserved list in app code (and optionally a DB check).
- `users.email`: store lower-cased; optionally switch to `citext`.
- Tokens: only SHA-256 hashes are stored.
