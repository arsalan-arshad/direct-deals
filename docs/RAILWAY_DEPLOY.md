# Railway deploy notes (Phase 10)

Deploy and DNS changes happen **only when Arsalan asks**. This page is a checklist, not a go-live order.

Companion: [RAILWAY_MIGRATE.md](RAILWAY_MIGRATE.md), project-store `railway-env-vars.md`, repo [`.env.example`](../.env.example).

## Already in place

- `railway.toml`: build → `releaseCommand = pnpm db:migrate` → `pnpm start`
- Health check: `GET /api/health`
- Public origin: `https://deals.arsalandev.studio` (`NEXT_PUBLIC_APP_URL`)

## Before inviting real pilots

1. Confirm migrations applied (releaseCommand or one-shot migrate).
2. Set Phase 6+ secrets on `web` (**generate**, do not invent placeholders):
   - `AUTH_SECRET` — `openssl rand -base64 32`
   - `AUTH_URL=https://deals.arsalandev.studio`
   - `AUTH_INVITE_ONLY=false` (open self sign-up; set `true` only for closed pilots)
   - `PLATFORM_ADMIN_EMAILS` — Arsalan’s email
   - `HASH_PEPPER` — long random string
   - `ADMIN_TOKEN` — `openssl rand -base64 32`
3. Resend:
   - Verified sending domain for `EMAIL_FROM`
   - `RESEND_API_KEY` when ready for real delivery (empty → console only)
   - Create webhook → `https://deals.arsalandev.studio/api/webhooks/resend`
   - Events: `email.bounced`, `email.complained` (optional `suppression.added`)
   - Paste signing secret into `RESEND_WEBHOOK_SECRET` (`whsec_…`)
4. Optional: PostHog keys; CSP already allows `*.posthog.com`.
5. Smoke: `/api/health`, one fictional brief, magic-link login, Accept path.
6. Do **not** production-seed Book Erin as live; keep demos `demo_private`.

## Explicit non-actions for agents

- Do not `railway up` / change DNS / share demo links / email real people unless Arsalan asks.
- Do not commit secret values.
