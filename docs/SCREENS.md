# Screens: wireframe descriptions

Text wireframes for each MVP screen. Layouts are mobile-first (390px) and scale to desktop (max content width ~1120px). Copy in quotes is suggested UI copy. Use [../assets/tokens.css](../assets/tokens.css) for colours and type.

Legend: `[Button]` · `( )` optional · `{dynamic}`

---

## S1. Landing page `/`

Marketing page: brand-first hero + how-it-works. First viewport is one composition (Direct Deals name, one headline, one support line, CTAs, full-bleed doorway atmosphere). Steps sit below.

```text
┌───────────────────────────────────────┐
│ [logo] Direct Deals          [Sign in] │
│                                       │
│  Direct Deals          ║ doorway mark │
│  Brand deals, straight ║ (sm+: paper  │
│  to creators.          ║  cutout;     │
│  Screened by Gatekeeper. mobile: ink) │
│  Approved by you and your agency.     │
│                                       │
│  [See an example creator page]        │
│  [Creators: create your page]         │
├───────────────────────────────────────┤
│  How it works                         │
│  1. Creator public page               │
│  2. Brands send a brief               │
│  3. Gatekeeper screens it             │
│  4. You or your agency decide         │
└───────────────────────────────────────┘
```

- No demo links on the landing page.
- Typography: Syne (display) + Source Sans 3 (body) via `next/font`; colours stay on `assets/tokens.css`.
- Hero keeps the wordmark fully on the paper side on desktop; mobile hero is ink with paper text.
- On mobile, the paper doorway cutout is hidden so it does not read as a stuck white card; the ink wash is the full-bleed mark.

## S2. Public creator page `/@handle`

```text
┌───────────────────────────────────────┐
│ (cover / header colour)               │
│   (photo)  {Display name}             │
│            @{handle}                  │
│            Managed by {Agency}  ›     │
│                                       │
│  {Short bio, 1–3 lines}               │
│  Book me for: [Presenting] [Reels] …  │
│                                       │
│  ┌ Stats ─────────────────────────┐   │
│  │ Instagram   {count | Not visible}│ │
│  │ TikTok      {count | Not visible}│ │
│  │ YouTube     {count | Not visible}│ │
│  │ Last updated: {2 Dec 2026}       │ │
│  └──────────────────────────────────┘ │
│                                       │
│  Past brands: (logo) (logo) {name}    │
│                                       │
│  Packages                             │
│  ┌───────────────────────────────┐    │
│  │ 1 Reel + 3 Stories            │    │
│  │ {short description}           │    │
│  │ Starting from {value} | Request a quote │
│  │ [Select]                      │    │
│  └───────────────────────────────┘    │
│  ┌───────────────────────────────┐    │
│  │ Event hosting                 │    │
│  └───────────────────────────────┘    │
│                                       │
│  We don't work with: [Alcohol] [Gambling] │
│                                       │
│  ╔═══════════════════════════════╗    │
│  ║      [ Send a brief ]         ║    │
│  ╚═══════════════════════════════╝    │
└───────────────────────────────────────┘
```

Rules:
- Sticky **Send a brief** button on mobile at the bottom.
- Stats with no confirmed value show **"Not visible"**, never 0 or a guess.
- "Last updated" = the most recent `stat_updated_at` across platforms; per-platform dates on hover/tap.
- The "Managed by {Agency}" badge links to the agency website only if the agency set one.
- Selecting a package on this page pre-fills the package in the brief form (`/@handle/brief?package={id}`). Soft navigation between packages (or Send a brief → Select) must update the Package field — do not rely on a one-time uncontrolled `defaultValue`.
- Empty sections are hidden (no "0 past brands").

## S3. Demo / mockup page `/demo/[slug]?t=…`

Same layout as S2, plus:

```text
┌───────────────────────────────────────────┐
│ ⚠ UNOFFICIAL MOCKUP — Private preview.    │
│   Not affiliated with or endorsed by      │
│   {Creator name} or {Agency}.             │
├───────────────────────────────────────────┤
│  … S2 content …                           │
│                                           │
│  [ Send a brief ]  (disabled)             │
│  "This is a private mockup. Briefs are    │
│   not accepted."                          │
└───────────────────────────────────────────┘
```

- `<meta name="robots" content="noindex, nofollow, noarchive">` and header `X-Robots-Tag: noindex, nofollow, noarchive`.
- Invalid or missing token → 404 (do not reveal that the demo exists).
- Never listed in sitemaps or on the landing page.
- See [DEMO_PAGES.md](DEMO_PAGES.md).

## S4. Brand brief form `/@handle/brief`

```text
┌───────────────────────────────────────┐
│ ← Back to {Creator}                   │
│ Send a brief to {Creator}             │
│                                       │
│ Brand name *            [__________]  │
│ Brand website *         [https://__]  │
│ Your name *             [__________]  │
│ Work email *            [__________]  │
│ Package                 [Select ▾]    │
│   options: packages… + "Not sure"     │
│ Campaign dates          [start]–[end] │
│                         ☐ Flexible    │
│ Budget range *          [Select ▾]    │
│   e.g. ranges + "Prefer not to say"   │
│ Product link            [https://__]  │
│ Message                 [            ]│
│                         [            ]│
│ (honeypot hidden field)               │
│                                       │
│ ☐ I agree my details are shared with  │
│   {Creator}{ and {Agency}} if the     │
│   brief is accepted. *                │
│                                       │
│            [ Submit brief ]           │
└───────────────────────────────────────┘
```

- Budget ranges are **configurable labels** stored in app config (for example ordered bands plus "Prefer not to say"). Labels include the creator page currency (e.g. `AUD 500 – 1,000`). They are data-entry options, nothing more.
- Required fields marked `*`. Inline validation messages.
- If the creator page is a demo or has briefs disabled: this route returns 404 or shows the disabled notice. Enforced server-side.
- Privacy note under the button: "We'll email you updates about this brief. We only share your contact details with {Creator} if they accept."

## S5. Brief submitted confirmation

```text
┌───────────────────────────────────────┐
│  ✓  Your brief is under review        │
│                                       │
│  Thanks, {Contact name}. We've sent a │
│  confirmation to {masked email}.      │
│                                       │
│  Gatekeeper may email you 1–2 short   │
│  questions to help {Creator} decide.  │
│                                       │
│  [ Check brief status ]               │
└───────────────────────────────────────┘
```

## S6. Brand clarification page `/clarify/[token]`

```text
┌───────────────────────────────────────┐
│ A couple of quick questions about     │
│ your brief to {Creator}               │
│                                       │
│ 1. {Question 1}                       │
│    [________________________]         │
│ 2. {Question 2} (optional)            │
│    [________________________]         │
│                                       │
│            [ Send answers ]           │
└───────────────────────────────────────┘
```

- Token single-use, expires after 7 days. Used/expired → "This link is no longer active" + status link.

## S7. Brand status page `/brief-status/[token]`

```text
┌───────────────────────────────────────┐
│ Your brief to {Creator}               │
│                                       │
│ Submitted      4 Dec 2026             │
│ Status         Under review           │
│                                       │
│ (If accepted: "Contact details were   │
│  shared by email.")                   │
└───────────────────────────────────────┘
```

- Brand-facing status text: **Under review**, **Accepted**, **Declined**. Never show Gatekeeper scores, checks or internal notes to brands.

## S8. Sign in `/login` and `/verify`

```text
┌───────────────────────────────────────┐
│ Sign in to Direct Deals               │
│ Email        [________________]       │
│              [ Send magic link ]      │
│ We'll email you a sign-in link.       │
└───────────────────────────────────────┘
```

- Magic link **only** on `/login`. Platform-admin email+password lives on **`/admin`** (see admin gate below), not here.
- If the visitor **already has a session**, `/login` does **not** show the form — redirect to `/admin` (platform admin), `/onboarding` (needs onboarding), or `/dashboard` (else). Honour a safe same-origin `?next=` when present.
- Open self sign-up by default: any email may request a magic link. Verify screen always uses neutral copy (no email enumeration). Optional `AUTH_INVITE_ONLY=true` restores the pilot invite gate.
- After a successful send (neutral path), the send/resend control is **disabled for 5 minutes** with a visible countdown (`Resend in m:ss`). The client stores the cooldown in `localStorage` keyed by email so a refresh does not bypass it; the server also enforces a per-email 5-minute bucket (plus the existing hourly IP `LOGIN_RATE_LIMIT_PER_IP_PER_HOUR`).
- `/verify` offers **Resend magic link** for the last requested email (same cooldown). "Use a different email" returns to `/login`.
- New users without a creator page or agency membership go to `/onboarding` (Creator or Agency).

## S8b. Platform admin sign-in `/admin` (unauthenticated)

```text
┌───────────────────────────────────────┐
│ Platform admin sign-in                │
│ Admin email  [________________]       │
│ Password     [________________]       │
│              [ Sign in as admin ]     │
└───────────────────────────────────────┘
```

- Unauthenticated `/admin` shows email + password (env `PLATFORM_ADMIN_PASSWORD`; Arsalan sets). Same Credentials / allowlist flow as before — only the URL changed.
- After success, hard-navigate into the admin UI **without** flashing invalid credentials (ADR-039 / ADR-040). Signed-in non-admins still get **HTTP 404** (no existence leak).
- Creators/agencies do not use passwords; link them to `/login` for magic link.

## S9. Dashboard: briefs list `/dashboard`

```text
┌──────────────────────────────────────────────────────┐
│ Direct Deals   [Briefs] [My page] [Agency]   {avatar} │
├──────────────────────────────────────────────────────┤
│ Briefs                                               │
│ Creator: [All ▾]   Status: [New ▾]   Sort: [Newest ▾]│
│                                                      │
│ ┌──────────────────────────────────────────────────┐ │
│ │ {Brand}        {Package}      {Budget range}     │ │
│ │ Gatekeeper: ● 82  "Serious, fits, budget OK"     │ │
│ │ Status: New            {Creator} (agency view)   │ │
│ └──────────────────────────────────────────────────┘ │
│ ┌──────────────────────────────────────────────────┐ │
│ │ {Brand}        …                                  │ │
│ │ Gatekeeper: ● 41  "Budget below package"         │ │
│ │ Status: New   · Awaiting brand answers           │ │
│ └──────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────┘
```

- Score chip colours: 75–100 strong (green), 50–74 possible (amber), 0–49 weak (grey/red). Never rely on colour alone; show the number and summary.
- Screening-state badges: "Screening…", "Awaiting brand answers", "Screening unavailable".
- The "Creator" column/filter appears only for agency members.

## S10. Dashboard: brief detail `/dashboard/briefs/[id]`

```text
┌──────────────────────────────────────────────────────┐
│ ← Briefs                                             │
│ {Brand}  ·  {brand website ↗}                        │
│ Status: New                                          │
│                                                      │
│ Package        {Package}                             │
│ Campaign dates {start} – {end} / Flexible            │
│ Budget range   {range}                               │
│ Product        {link ↗}                              │
│ Message        {message}                             │
│                                                      │
│ ┌ Gatekeeper ───────────────────────────────────┐    │
│ │ Score 82 · Strong                             │    │
│ │ "Serious, fits, budget OK"                    │    │
│ │ ✓ Brand looks real (email domain matches site)│    │
│ │ ✓ Budget fits selected package                │    │
│ │ ✓ No no-go conflict found                     │    │
│ │ Clarifications: Q… A…                         │    │
│ └───────────────────────────────────────────────┘    │
│                                                      │
│ Contact details: hidden until you accept             │
│                                                      │
│ Internal note [____________] (creator/agency only)   │
│                                                      │
│      [ Decline ]            [ Accept ]               │
└──────────────────────────────────────────────────────┘
```

- If the viewer is not allowed to decide (approval_mode), buttons are disabled with "Your agency gives final approval" (or the reverse).
- Accept confirmation dialog: "Accept this brief? We'll email both sides with each other's contact details."
- Decline confirmation dialog: optional polite reason category (for example "Not a fit right now", "Dates unavailable"). The brand email stays generic and polite.

## S11. Page editor `/dashboard/creators/[creatorId]/edit`

Tabs: **Profile · Stats · Past brands · Packages · No-go list · Settings**

```text
┌──────────────────────────────────────────────────────┐
│ ⚠ Some stats are more than 30 days old. Update your  │
│   stats so brands see current numbers. [Update now]  │
├──────────────────────────────────────────────────────┤
│ [Profile] [Stats] [Past brands] [Packages] [No-go]   │
│                                                      │
│ Stats                                                │
│ Platform    Followers        Last updated            │
│ Instagram   [ 926000    ]    2 Dec 2026              │
│ TikTok      [ Not visible ]  –                       │
│ [+ Add platform]                                     │
│                                                      │
│ Packages                                             │
│ Title [1 Reel + 3 Stories]                           │
│ Description [……………]                                  │
│ Show: (•) Starting from [value] ( ) Request a quote  │
│ [+ Add package]                                      │
│                                                      │
│ No-go list                                           │
│ [Alcohol ×] [Gambling ×] [Crypto ×] [+ Add]          │
│                                                      │
│                       [ Preview ]  [ Save ]          │
└──────────────────────────────────────────────────────┘
```

- "Not visible" is an explicit checkbox per platform ("I don't want to show this number" or "Not confirmed").
- Handle changes are admin-only after publishing (avoid breaking shared links).
- Settings tab: page visibility is read-only for creators if the page is a demo (platform admin controls demo/consent).

## S12. Agency overview `/dashboard/agency`

```text
┌──────────────────────────────────────────────────────┐
│ {Agency name}                                        │
│                                                      │
│ Roster                                               │
│ {Creator A}  @{handle}  New briefs: 3   [Edit page]  │
│ {Creator B}  @{handle}  New briefs: 0   [Edit page]  │
│ [+ Invite creator]                                   │
│                                                      │
│ Team                                                 │
│ {Member} admin · {Member} member   [+ Invite member] │
│                                                      │
│ Approval setting (per creator)                       │
│ {Creator A}: ( ) Creator ( ) Agency (•) Either       │
└──────────────────────────────────────────────────────┘
```

## S13. Stats reminder email landing

Clicking "Update stats" in the reminder email opens S11 on the **Stats** tab (after sign-in).

## S14. Error and empty states

| State | Copy |
|---|---|
| Unknown handle | "This page doesn't exist." + link to landing |
| No briefs yet | "No briefs yet. Share your page link with brands." |
| Screening unavailable | "Screening unavailable for this brief. You can still review it." |
| Rate limited | "Too many requests. Please try again in a few minutes." |
| Demo link invalid | 404 page |
