# Database (Drizzle)

ORM: **Drizzle ORM** + **drizzle-kit**. Source of truth for tables: [`docs/DATA_MODEL.md`](../../docs/DATA_MODEL.md). Railway migrate notes: [`docs/RAILWAY_MIGRATE.md`](../../docs/RAILWAY_MIGRATE.md).

## Layout

| Path | Contents |
|---|---|
| `schema/enums.ts` | All Postgres enums |
| `schema/auth.ts` | Auth.js adapter tables (`user`, `account`, `session`, `verificationToken`) |
| `schema/users-agencies-creators.ts` | `users`, `agencies`, `agency_members`, `creators`, `agency_creators` (+ demo check constraint, one-active-agency index) |
| `schema/creator-content.ts` | `creator_stats`, `past_brands`, `packages`, `no_go_categories`, `creator_no_go_categories` |
| `schema/briefs.ts` | `briefs`, `screening_runs`, `brief_clarifications` |
| `schema/system.ts` | `outbound_emails`, `email_suppressions`, `rate_limit_buckets`, `audit_events` |
| `schema/index.ts` | Barrel export |
| `migrations/` | Generated SQL + drizzle meta (commit these) |
| `client.ts` / `index.ts` | postgres.js + Drizzle client |
| `seed/` | Seed script + plan |

## Commands

```bash
cp .env.example .env.local   # set DATABASE_URL
pnpm db:generate             # drizzle-kit generate → migrations/
pnpm db:migrate              # apply migrations
pnpm db:seed                 # fictional + no-go + Book Erin demo_private
pnpm db:studio               # drizzle studio
```

Constraints enforced in SQL:

- `demo_pages_no_briefs`: `visibility = demo_private` ⇒ `briefs_enabled = false`
- `agency_creators_one_active_per_creator`: partial unique on `creator_id` where `status = 'active'`

Handle format `^[a-z0-9._]{2,30}$` and the reserved list are enforced in app code: [`src/modules/creators/handles.ts`](../modules/creators/handles.ts).

Self sign-up adds `pending_review` visibility, ownership verification columns on `creators`, and `users.disabled_at` (migration `0001_self_signup_onboarding`).

## Notes

- Auth.js tables stay separate from product `users`; link via `users.auth_user_id`.
- Tokens: only SHA-256 hashes are stored.
- Seed prints the Book Erin demo URL **once** to the local console; never commit the raw token. Do not seed production with official-looking demo data.
