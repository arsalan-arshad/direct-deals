# Railway Postgres migrate (Phase 1)

How Direct Deals applies Drizzle migrations on Railway. Companion: project-store [railway-env-vars.md](../../..) is outside the repo; in-repo env list is [`.env.example`](../.env.example).

## What runs where

| Environment | Migrate | Seed |
|---|---|---|
| Local Docker / VM Postgres | `pnpm db:migrate` | `pnpm db:seed` (fictional + private Book Erin demo) |
| Railway `web` (production) | **Yes** — `releaseCommand` in [`railway.toml`](../railway.toml) | **No** — do not seed official-looking demo data on production |

`releaseCommand = "pnpm db:migrate"` runs once per deploy before `pnpm start`, using the service `DATABASE_URL`.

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

## One-shot migrate (when releaseCommand is not enough)

If you need to migrate without a full app redeploy (or to verify CLI access):

```bash
# From a linked checkout, with Railway CLI authenticated:
railway run --service web pnpm db:migrate
```

This uses `web`'s `DATABASE_URL` as the process env. Still **do not** run `pnpm db:seed` against production.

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

- Next deploy of `web` will also run migrate via `releaseCommand`.
- Keep Book Erin (and any real-person pages) `demo_private` with `briefs_enabled = false` until recorded consent.
- Local seed may print a one-time demo URL to the console; that raw token is not committed.
