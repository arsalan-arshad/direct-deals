# Creator research notes (for seed and demo)

These notes summarise what Arsalan's research on creator profiles found, as discussed in the group chat in early December 2026. They explain **why** Direct Deals exists and guide **seed/demo content**. They contain only public, non-sensitive observations. Do not add private contact details, private messages or guessed numbers.

## 1. Pattern findings (across the researched profiles)

| # | Pattern | What it looked like | What Direct Deals does about it |
|---|---|---|---|
| 1 | **Stale media kits** | A creator's agency page listed an older Instagram follower count than the live profile. | Manual stats with a visible **"Last updated"** date; reminder after 30 days. |
| 2 | **Mixed inboxes** | Brands, talent and spam inquiries go to the same public email address. | Structured brief form + Gatekeeper screening so serious, fitting briefs stand out. |
| 3 | **Broken or parked creator websites** | Several creators' websites were down or showed a parking page, so brands had nowhere clear to go. | A reliable public brand page on `deals.arsalandev.studio/@handle`. |
| 4 | **Agency gatekeeping** | All but one of the researched creators were managed by an agency (for example Outloud, Tiddle, MVE, Atarimae). Brands email the agency contact. | Agency mode: roster, agency inbox, approval setting, "Managed by {Agency}" badge. |
| 5 | **No visible packages** | Brands couldn't see what they could book or how to start. | Packages on the page + "Send a brief". |

**Wording caution:** a **parked website does not mean a closed business**. Email on the same domain may still work (for example through Microsoft 365). In any copy or demo, say "website not live" / "showing a parking page", never "closed".

## 2. Erin Holland (first demo: "Book Erin")

| Item | Note | Use in seed? |
|---|---|---|
| Name | Erin Holland | Yes |
| Instagram | `@erinvholland` | Yes |
| Public role | Australian TV host and cricket presenter | Yes (short descriptor) |
| Agency | Managed by **Atarimae** | Yes ("Managed by Atarimae" badge on the demo) |
| Instagram followers | An agency page showed **814K**; the live profile showed about **926K**. Conflicting, not confirmed. | **No. Show "Not visible".** |
| Website | Her group's domain has shown a GoDaddy parking page; email on the domain uses Microsoft 365. | Do not link a website. Do not call it closed. |
| Past brands | Not confirmed in this kit | Leave empty |
| Packages | Not confirmed | Only generic example titles, labelled "Example package" |
| No-go categories | Alcohol/casino were mentioned only as **illustrative** examples in chat | Leave empty |
| Consent | Not given | Demo stays private, noindex, form disabled |

## 3. Other creators in the research (context only)

The research also looked at other creators and their agencies (for example Hailey with Tiddle, Kiki with MVE, and others). They are possible **later pilots**, but they are **not** demo seeds in this kit. Do not create pages about them without their agreement.

## 4. Seed rules (summary)

1. Public information only.
2. If a value is missing or sources conflict → store `NULL` / `is_visible = false` → display **"Not visible"**.
3. Never guess follower counts, brands, packages, rates or contact details.
4. No real people's photos unless they provide or approve them.
5. No private emails or phone numbers in seed data.
6. All demo pages: private, noindex, "Unofficial mockup", briefs disabled. See [../docs/DEMO_PAGES.md](../docs/DEMO_PAGES.md).

## 5. Generic fictional seed creators

For development and tests use **fictional** creators and brands on `example` domains, for example:

- Creator "Alex Sample" `@alexsample`, fictional, managed by fictional agency "Sample Talent".
- Brand "Harbour Swim Co" `harbourswim.example`.

This keeps tests realistic without using real people.
