# Railway Postgres migrate (Phase 1)

How Direct Deals applies Drizzle migrations on Railway. Companion: project-store [railway-env-vars.md](../../..) is outside the repo; in-repo env list is [`.env.example`](../.env.example).

## What runs where

| Environment | Migrate | Seed |
|---|---|---|
| Local Docker / VM Postgres | `pnpm db:migrate` | `pnpm db:seed` (fictional + private Book Erin demo) |
| Railway `web` (production) | **Yes** — `preDeployCommand` in [`railway.toml`](../railway.toml) | **Not** `pnpm db:seed` — never Book Erin / official-looking demos. Optional: `pnpm db:seed:alexsample` (fictional live `@alexsample` only) after Arsalan’s explicit approval |

`preDeployCommand = ["pnpm db:migrate"]` must run once per deploy before `pnpm start`, using the service `DATABASE_URL`. Railway’s config-as-code field is **`preDeployCommand`** — the old `releaseCommand` key is ignored and will not migrate the database.

**Verify both places:** `railway.toml` **and** the live `web` service instance (`preDeployCommand` must be non-null in the Railway GraphQL `serviceInstances` payload). After #34, CaC mapped the field in deploy meta while the service instance still had `preDeployCommand: null`, so migrate never ran and `creators.currency` was missing in production. If the instance is null, set it:

```bash
# GraphQL mutation serviceInstanceUpdate with input.preDeployCommand = ["pnpm db:migrate"]
# Or: railway ssh --service web -- pnpm db:migrate  (one-shot; still fix the instance)
```

`GET /api/health` returns **503** `schema_unavailable` when `creators.currency` is missing — treat that as a failed migrate, not a healthy deploy.

## Prefer private `DATABASE_URL`

On the Railway **`web`** service, `DATABASE_URL` should reference the Postgres plugin private URL (example shape only):

```bash
# Already set in Phase 0 as a Railway reference (do not invent values):
# DATABASE_URL=${{Postgres.DATABASE_URL}}
```

Confirm in the dashboard or CLI (redact the password when pasting logs):

```bash
railway link -p 5c761139-0d63-4e1c-bde8-6033f4b4af5f -e production -s web
railway variables --service web
```

Prefer the **private** network URL Railway injects for plugin ↔ service traffic. Do not commit connection strings.

## One-shot migrate (when preDeployCommand is not enough)

If you need to migrate without a full app redeploy (or to verify CLI access):

```bash
# From a linked checkout, with Railway CLI authenticated:
railway run --service web pnpm db:migrate
```

This uses `web`'s `DATABASE_URL` as the process env. Still **do not** run `pnpm db:seed` against production.

### Optional: fictional `@alexsample` only (approved one-shot)

When Arsalan has approved a production public-page smoke handle, seed **only** shared no-go categories + live fictional `@alexsample` (no Book Erin, no `@jordandemo`, no briefs):

```bash
# Private Postgres is not reachable from outside Railway. Prefer an SSH tunnel:
railway connect Postgres --tunnel-only -P 15432
# In another shell, point DATABASE_URL at 127.0.0.1:15432 (rewrite host/port only;
# never commit or paste the password), then:
pnpm db:seed:alexsample
```

If `railway run --service web …` works from inside Railway’s network, that path is fine too — still use `db:seed:alexsample`, never `db:seed`.

## Auth required for CLI

`railway whoami` must succeed. If you see `Unauthorized. Please login with railway login`:

1. On a machine where Arsalan can complete OAuth: `railway login` (or `railway login --browserless` and finish the device code on a phone/laptop).
2. **Or** create a Railway account token at https://railway.com/account/tokens and export it for the agent/VM session only:

   ```bash
   export RAILWAY_TOKEN=…   # never commit; never invent
   railway whoami
   ```

3. Re-link: `railway link -p 5c761139-0d63-4e1c-bde8-6033f4b4af5f -e production -s web`
4. Confirm variables (redact secrets), then `railway run --service web pnpm db:migrate`

Agents must not invent tokens or paste real `DATABASE_URL` values into git or chat.

## After migrate

- Next deploy of `web` will also run migrate via `preDeployCommand`.
- Prefer `railway ssh --service web -- pnpm db:migrate` when the private `DATABASE_URL` host is not reachable from outside Railway (private network only).
- Keep Book Erin (and any real-person pages) `demo_private` with `briefs_enabled = false` until recorded consent. Do not create those rows on production.
- Local `pnpm db:seed` may print a one-time demo URL to the console; that raw token is not committed.
- `pnpm db:seed:alexsample` is the only production-oriented seed path; it never creates Book Erin.
