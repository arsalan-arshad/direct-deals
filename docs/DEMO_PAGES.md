# Demo / mockup pages

## 1. Why this exists

To show a creator or agency what their brand page could look like, Arsalan may prepare a page from **public** information before they sign up. Showing a real person's name, photo or numbers publicly without their agreement is not acceptable. So demo pages are a **first-class feature with strict defaults**.

The first demo is **"Book Erin"**: Erin Holland, Instagram `@erinvholland`, Australian TV host and cricket presenter, managed by **Atarimae**.

## 2. Rules for every demo/mockup page

| Rule | Implementation |
|---|---|
| **Private link only** | Served at `/demo/[slug]?t=<token>`; token is random (32 bytes, base64url), stored hashed in `creators.demo_token_hash`. Missing/invalid token → **404**. |
| **noindex** | `<meta name="robots" content="noindex, nofollow, noarchive">`, response header `X-Robots-Tag: noindex, nofollow, noarchive`, `Cache-Control: private, no-store`. Not in `sitemap.xml`. `robots.txt` disallows `/demo/`. |
| **"Unofficial mockup" banner** | Always visible at the top: "UNOFFICIAL MOCKUP: Private preview. Not affiliated with or endorsed by {display_name} or {agency_name}." |
| **Brief form disabled** | CTA shown disabled with "This is a private mockup. Briefs are not accepted." Server rejects `POST /api/briefs` for the creator with `403 briefs_disabled`. DB check: `visibility = 'demo_private'` ⇒ `briefs_enabled = false`. |
| **No outbound promotion** | Not linked from the landing page, public pages or sitemaps. |
| **Consent before going live** | Only a platform admin can change `visibility` from `demo_private`, and only if `consent_status = 'granted'` with `consent_recorded_at` and a short note. |
| **Public info only** | Seed content only from public sources. Unconfirmed values display **"Not visible"**. Never guess numbers, brands, packages or contact details. |
| **Photos** | Do not copy a creator's photos into the repo. Use a neutral placeholder avatar for demos unless the creator provides or approves an image. |
| **Removable** | If the creator or agency asks, the demo is deleted or its token rotated so the link stops working. |

## 3. Data flags (see [DATA_MODEL.md](DATA_MODEL.md))

```text
creators.visibility         = 'demo_private'
creators.briefs_enabled     = false
creators.consent_status     = 'not_requested'   (→ 'requested' → 'granted' | 'declined')
creators.demo_token_hash    = sha256(token)
creators.demo_label         = 'Unofficial mockup'
```

## 4. Access flow

```mermaid
sequenceDiagram
    autonumber
    actor V as Viewer (has demo link)
    participant MW as Middleware
    participant PG as Demo page
    participant DB as Postgres

    V->>MW: GET /demo/book-erin?t=TOKEN
    MW->>MW: Add X-Robots-Tag noindex, nofollow, noarchive
    MW->>PG: Forward
    PG->>DB: Find creator by slug where visibility = demo_private
    PG->>PG: Compare sha256(TOKEN) with demo_token_hash (timing-safe)
    alt valid
        PG-->>V: Page + "Unofficial mockup" banner, form disabled
    else invalid
        PG-->>V: 404
    end
```

## 5. "Book Erin" demo content (seed guidance)

Use **only** the points below. Anything not listed is **not visible**.

| Field | Value for seed | Status |
|---|---|---|
| Display name | Erin Holland | Public |
| Handle | `erinvholland` | Public Instagram handle |
| Short descriptor | Australian TV host and cricket presenter | Public |
| Managed by | Atarimae | Public (agency relationship referenced in research) |
| Instagram followers | **Not visible** | An agency page showed 814K while the live profile showed about 926K. These conflict and are not confirmed → do not seed a number. |
| TikTok / YouTube followers | **Not visible** | Not researched in this kit |
| Bio | Leave empty or use the short descriptor | Do not write a biography |
| Book me for | Leave empty | Not confirmed |
| Past brands | Leave empty | Not confirmed; do not list brands |
| Packages | Placeholder package titles allowed only if labelled as examples, for example "Example package: 1 Reel + 3 Stories" | Not Erin's real packages |
| No-go list | Empty | Examples in conversation (alcohol, casino) were illustrative, not confirmed as Erin's rules |
| Website | Do not link | Her group's website has shown a parking page; email on the domain uses Microsoft 365 and may still work. Do not describe the business as closed. |
| Photo | Placeholder avatar | See photo rule |

Seed file plan: [`src/db/seed/README.md`](../src/db/seed/README.md).

## 6. Checklist before sharing a demo link

- [ ] Page is `demo_private`, `briefs_enabled = false`.
- [ ] `noindex` meta tag and `X-Robots-Tag` header present (check with `curl -I`).
- [ ] "Unofficial mockup" banner visible on mobile and desktop.
- [ ] Form disabled in UI **and** server.
- [ ] Every number is either from a cited public source or "Not visible".
- [ ] No photos copied without permission.
- [ ] Link sharing is approved by Arsalan.
