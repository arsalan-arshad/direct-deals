# Prompt 03: Public creator page and demo pages

```text
Read AGENTS.md, docs/SCREENS.md (S2, S3), docs/DEMO_PAGES.md, docs/API_ROUTES.md (§1–2) and .cursor/rules/security-privacy.mdc.

Task: build the public creator page and the demo/mockup feature (Phases 2–3 in docs/TASKS.md).

Requirements:
- Middleware rewrite /@handle -> internal route app/[handle].
- Public page sections: header + photo, bio, "Book me for", stats with "Last updated", past brands, packages (display "starting from" value or "Request a quote"), no-go list, "Managed by {Agency}" badge, "Send a brief" CTA (sticky on mobile).
- Stats with no visible value render "Not visible". Hide empty sections.
- Public route serves only visibility live/unlisted; unlisted gets noindex.
- Demo route /demo/[slug]?t=token: timing-safe hashed token check, invalid -> 404; meta robots + X-Robots-Tag "noindex, nofollow, noarchive"; Cache-Control private, no-store; "Unofficial mockup" banner; disabled CTA.
- robots.txt disallow /demo/; sitemap excludes demos.
- The "Book Erin" demo uses only seeded public info.
- Tests: invalid demo token -> 404; demo pages carry noindex headers.

Tick Phases 2–3 in docs/TASKS.md and summarise.
```
