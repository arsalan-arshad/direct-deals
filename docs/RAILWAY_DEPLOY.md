# Railway deploy notes (Phase 10)

Deploy and DNS changes happen **only when Arsalan asks**. This page is a checklist, not a go-live order.

Companion: [RAILWAY_MIGRATE.md](RAILWAY_MIGRATE.md), project-store `railway-env-vars.md`, repo [`.env.example`](../.env.example).

## Already in place

- `railway.toml`: build → `preDeployCommand = ["pnpm db:migrate"]` → `pnpm start`
- Health check: `GET /api/health`
- Public origin: `https://deals.arsalandev.studio` (`NEXT_PUBLIC_APP_URL`)

## Before inviting real pilots

1. Confirm migrations applied (preDeployCommand or one-shot migrate).
2. Set Phase 6+ secrets on `web` (**generate**, do not invent placeholders):
   - `AUTH_SECRET` — `openssl rand -base64 32`
   - `AUTH_URL=https://deals.arsalandev.studio`
   - `AUTH_INVITE_ONLY=false` (open self sign-up; `true` blocks magic-link **send** for unknown emails)
   - `PLATFORM_ADMIN_EMAILS` — Arsalan’s admin email(s)
   - `PLATFORM_ADMIN_PASSWORD` — `openssl rand -base64 32` (Arsalan sets; admin email+password on `/admin` only; never invent)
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

## Cron (E9 weekly stats reminders)

Production uses a **separate** Railway cron service (not the always-on `web` process):

| Setting | Value |
|---|---|
| Service | `stats-reminders-cron` |
| Image | `curlimages/curl` (pinned tag on Railway) |
| Cron schedule | `0 9 * * 1` (**UTC**; Mondays 09:00 → 14:00 Asia/Karachi) |
| Start command | `sh -c 'curl -fsS -X POST -H "Authorization: Bearer $CRON_SECRET" "https://deals.arsalandev.studio/api/cron/stats-reminders"'` |
| Env | `CRON_SECRET` — same value as `web` (prefer Railway reference `${{web.CRON_SECRET}}` in the dashboard so rotations stay in sync) |

Endpoint auth: `Authorization: Bearer $CRON_SECRET`. Empty secret on `web` → HTTP `503`. Wrong secret → `401`.

Useful CLI (linked project, Account token):

```bash
railway cron list --service stats-reminders-cron
railway cron run --service stats-reminders-cron --yes
# smoke without printing the secret:
railway run --service web -- sh -c 'curl -sS -o /dev/null -w "%{http_code}\n" -X POST -H "Authorization: Bearer $CRON_SECRET" "https://deals.arsalandev.studio/api/cron/stats-reminders"'
```

## Explicit non-actions for agents

- Do not `railway up` / change DNS / share demo links / email real people unless Arsalan asks.
- Do not commit secret values.
- Do not print `CRON_SECRET` (or other secrets) in logs, PRs, or chat.
