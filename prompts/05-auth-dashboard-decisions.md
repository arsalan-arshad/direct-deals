# Prompt 05: Auth, dashboard and decisions

```text
Read AGENTS.md, docs/USER_ROLES_AND_FLOWS.md, docs/SCREENS.md (S8–S10), docs/API_ROUTES.md (§4), docs/EMAILS.md.

Task: build auth and the creator/agency dashboard (Phases 6–7 in docs/TASKS.md).

Requirements:
- Auth.js v5 + Drizzle adapter + Resend magic links; invite-only sign-in for pilots.
- Role resolution: creator owner, agency member/admin, platform admin.
- Briefs list (S9): filters by status and creator, Gatekeeper score chip + summary, screening-state badges.
- Brief detail (S10): brief, Gatekeeper panel, clarifications, internal note; contact details hidden until accepted.
- Accept / Decline with confirmation; enforce approval_mode; idempotent decisions (409 already_decided).
- Emails: E4/E5 new brief (no brand contact details), E6/E7 intro on accept, E8 polite decline.
- Idempotent outbound email ledger; audit events.
- Tests for permissions, decision idempotency, email idempotency.

Never send real emails. Tick Phases 6–7 and summarise.
```
