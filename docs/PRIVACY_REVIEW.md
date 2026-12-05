# Privacy review (Phase 10)

Pilot readiness check against [AGENTS.md](../AGENTS.md) hard rules and [.cursor/rules/security-privacy.mdc](../.cursor/rules/security-privacy.mdc). Dated **5 Dec 2026**.

## Scope

Logs · outbound emails · Gatekeeper AI prompts · PostHog analytics · demo pages · Resend webhooks.

## Findings and mitigations

| Area | Status | Notes |
|---|---|---|
| **Server logs** | Pass (with fix) | Structured logs use brief/creator IDs and hashes. Console mailer now logs `toMasked` via `maskEmail` (not raw `to`). Gatekeeper logger uses input/cache hashes, never brief body or contact email. |
| **Audit events** | Pass | `audit_events.metadata` is IDs/enums only (schema comment + DATA_MODEL). |
| **Emails** | Pass | E4/E5 omit brand contacts; contacts share only on Accept (E6/E7). Decline has no scores/no-go. Suppressions via hashed `email_suppressions` + Resend webhook. |
| **AI prompts** | Pass (updated) | Exact Gemini/Groq user payload is `JSON.stringify(buildScreeningUserPayload(…))` plus a separate system prompt (`prompts/load.ts`). Sends `contact_email_domain` only — never full email or contact name. Brief `message` and clarification answers have emails/phones stripped (`strip-pii.ts`) before send. Treat all brief text as untrusted. Set `LLM_PROVIDER_PAID=true` only after confirming provider no-training terms (TODO before pilots). |
| **Analytics** | Pass for pilot | PostHog optional; session replay **off** (`disable_session_recording`). No emails/names/brief text in event properties (`instrumentation-client.ts`, `src/server/posthog.ts`). Do not enable replay until a fresh pass for pilot traffic. |
| **Demo pages** | Pass | Token gate, `noindex`/`nofollow`/`noarchive`, briefs disabled server-side, unofficial banner. |
| **Webhooks** | Pass | Resend route logs truncated email hashes + event types only after signature verify. |

## Residual / human-owned

- Set `HASH_PEPPER` on Railway before production traffic so hashes are not empty-pepper.
- Set `RESEND_WEBHOOK_SECRET` from Resend dashboard (never invent); point endpoint at `/api/webhooks/resend`.
- Confirm Gemini/Groq no-training on paid tiers; then set `LLM_PROVIDER_PAID=true`.
- Brand data deletion on request is supported at the product level; runbook for ops is still manual for MVP.
- Do not seed production with official-looking demos.

## Verdict

Safe to invite **fictional / consented pilots** once Railway env checkpoint 10 secrets are set by Arsalan. No real outreach from agents or CI.
