# Prompt 04: Brief form and Gatekeeper screening

```text
Read AGENTS.md, docs/SCREENS.md (S4–S7), docs/GATEKEEPER_SCREENING.md, docs/API_ROUTES.md (§3), docs/EMAILS.md.

Task: build the brand brief form and Gatekeeper screening (Phases 4–5 in docs/TASKS.md).

Requirements:
- Brief form (S4) with Zod validation, configurable budget range labels, consent checkbox, honeypot.
- POST /api/briefs: rate limits, reject demo/briefs-disabled creators with 403 briefs_disabled, create status token (hashed), queue E2 "under review".
- Gatekeeper module in src/modules/gatekeeper/ with no Next.js imports:
  - deterministic checks (SSRF-safe website check, parked detection, email domain match, free-mail, no-go keywords, budget fit)
  - LLM wrapper Gemini -> Groq failover, JSON mode, 8s timeout
  - system prompt v1 from the doc, correction retry, Zod output schema, post-checks (no-go cap, spam rules, band clamp)
  - store screening_runs; update latest_score / latest_summary / screening_state
  - clarifying questions (max 2, first run only): E3 email, /clarify/[token], one re-screen
  - fallback needs_review
- Send only the email domain to the LLM.
- Eval fixtures with >= 15 fictional cases.
- Tests for checks, schema, post-checks.

Never let screening change brief status. Never send real emails. Tick Phases 4–5 and summarise.
```
