# Seed plan

Implemented by [`seed.ts`](./seed.ts) (local/dev) and [`seed-fictional-alexsample.ts`](./seed-fictional-alexsample.ts) (fictional-only `@alexsample`). Run with a migrated `DATABASE_URL`. Follow [`docs/DEMO_PAGES.md`](../../../docs/DEMO_PAGES.md) and [`context/creator-research.md`](../../../context/creator-research.md).

| Script | Command | Contents |
|---|---|---|
| Local/dev | `pnpm db:seed` | No-go categories, fictional `@alexsample`, `@jordandemo`, Book Erin `demo_private`, fictional briefs |
| Fictional live only | `pnpm db:seed:alexsample` | No-go categories + live fictional `@alexsample` only (Sample Talent badge, packages, stats, past brands, public no-go) |

**Do not** run `pnpm db:seed` against Railway production — it seeds a private Book Erin demo and fictional briefs that must not look official on the live site. Production public smoke may use `pnpm db:seed:alexsample` **only** after Arsalan’s explicit approval (see [`docs/RAILWAY_MIGRATE.md`](../../../docs/RAILWAY_MIGRATE.md)).

## 1. Shared no-go categories (starter list)

| slug | label | example keywords |
|---|---|---|
| alcohol | Alcohol | beer, wine, spirits, brewery, liquor |
| gambling | Gambling | casino, betting, sportsbook, poker |
| crypto | Crypto | crypto, token, nft, exchange |
| tobacco | Tobacco / vaping | tobacco, vape, nicotine |
| adult | Adult content | (keep minimal; review with Arsalan) |
| weapons | Weapons | firearms, guns |
| political | Political campaigns | campaign, party, election |

Keywords are screening hints only. A keyword match sets `no_go_match = fail` for the deterministic check; the LLM confirms context.

## 2. Fictional dev data (safe for tests)

- Agency: **"Sample Talent"** (fictional) with admin `sam@sample-talent.example` and member `alex@example.com`
- Creator: **"Alex Sample"** `@alexsample`, `visibility = live`, polished fictional lifestyle copy (see `alexsample-content.ts`), example packages:
  - "1 Reel + 3 Stories" (starting from AUD 1,500)
  - "Half-day event appearance" (starting from AUD 2,800)
  - "3-month brand retainer" (starting from AUD 4,500 / month)
  - Past brands (delete-then-insert on upsert / migration `0004`): Harbour Swim Co, North Shore Studio
- Creator: **"Jordan Demo"** `@jordandemo`, `visibility = demo_private`, briefs disabled, for testing demo behaviour.
- Briefs: a few fictional briefs from brands on `example` domains with different screening outcomes.

## 3. "Book Erin" demo (private)

| Field | Seed value |
|---|---|
| `handle` | `erinvholland` |
| `display_name` | Erin Holland |
| `bio` | "Australian TV host and cricket presenter" (short descriptor only) |
| `location_label` | Australia |
| Agency link | Atarimae (`active`), `show_managed_by_badge = true` |
| `visibility` | `demo_private` |
| `briefs_enabled` | `false` |
| `consent_status` | `not_requested` |
| `demo_label` | "Unofficial mockup" |
| `demo_token_hash` | hash of a freshly generated token; print the demo URL **once** to the local console for Arsalan, never commit it |
| Stats | Instagram, TikTok, YouTube rows with `follower_count = NULL`, `is_visible = false` → "Not visible" |
| Past brands | none |
| Packages | none, or titles prefixed "Example package:" |
| No-go list | none |

Do **not** seed 814K or ~926K for Instagram: the sources conflict and neither is confirmed.

## 4. Seed rules

- Public information only. Never guess.
- No real photos. Use a placeholder avatar.
- No private email addresses.
