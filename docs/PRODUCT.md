# Direct Deals: product

*Working name: **Direct Deals**. Planned domain: `deals.arsalandev.studio`. Status: pre-build, docs only (4 Dec 2026).*

## 1. One-line description

Direct Deals gives every creator a public **brand page** where brands can see clear, dated information and packages, and send a brief directly. **Gatekeeper** screens each brief, and the creator or their **agency** accepts or declines it.

## 2. The problem

From Arsalan's research on creator profiles (summarised in [../context/creator-research.md](../context/creator-research.md)):

1. **Media kits go stale.** Example: one creator's agency page still showed 814K Instagram followers while the live profile showed about 926K.
2. **Brands can't see what's on offer** (packages) or whether the creator is available.
3. **Inboxes are mixed.** Brand, talent and spam inquiries land in the same address, so serious briefs get buried.
4. **Creator websites are often broken or parked**, so brands don't know where to go. A parked website does not mean the business is closed; email on that domain may still work.
5. **Agencies sit in the middle.** Most of the researched creators are managed by an agency. Any tool has to work *with* agencies, not around them.

## 3. Who uses it

| Persona | Goal | Pain today |
|---|---|---|
| **Brand / brand marketer** | Book the right creator quickly with correct info | Stale kits, unknown contact, unclear packages |
| **Creator** | Receive serious, fitting brand requests without inbox noise | Spam, low-fit requests, repeated questions about stats |
| **Agency / talent manager** | Handle many creators' brand requests in one place and keep control of approvals | Scattered inboxes, outdated kits per talent |

## 4. Core features (MVP)

### 4.1 Public creator page (`/@handle`)

- Photo, short bio, and **"Book me for"** (for example presenting, Reels, event hosting).
- **Platform stats:** per platform (Instagram, TikTok, YouTube, other) follower count entered manually by the creator or agency, with a **"Last updated: {date}"** line.
- **Past brands:** names or logos the creator chooses to show.
- **Packages:** for example "1 Reel + 3 Stories", "Event hosting", "3-month ambassador". Each package has a display option: show a **"starting from"** value, or show **"Request a quote"**.
- **No-go categories:** categories the creator will not work with (for example alcohol, gambling, crypto). Shown publicly so mismatched brands self-select out, and used by Gatekeeper.
- **"Managed by {Agency}"** badge when an agency manages the creator.
- Primary call to action: **Send a brief**.

### 4.2 Brand brief form

Fields: brand name, website, contact name, contact email, package (or "not sure"), campaign dates (start/end or flexible), budget range, product link, short message.

On submit:
1. The brief is saved.
2. **Gatekeeper screening** runs:
   - Is the brand real? (website reachable, email domain vs website domain)
   - Does the budget fit the selected package?
   - Does anything conflict with the no-go list?
   - It may ask the brand **1–2 clarifying questions**.
   - It outputs a **score (0–100)** and a **one-line summary** (for example "Serious, fits, budget OK").
3. The brand receives **"Your brief is under review"**.
4. The creator/agency is notified of a new brief (without the brand's contact details).

Full design: [GATEKEEPER_SCREENING.md](GATEKEEPER_SCREENING.md).

### 4.3 Creator / agency dashboard

- List of briefs: brand, package, budget range, Gatekeeper score + summary, status (**New / Accepted / Declined**).
- Brief detail: full brief, screening checks, clarification Q&A, decision buttons.
- **Accept:** contact details are shared with both sides by email so the conversation continues directly.
- **Decline:** the brand receives a polite automatic email.
- Agency view: all managed creators' briefs in one inbox, filterable by creator.

### 4.4 Page editor

- Edit bio, photo, "book me for", stats, past brands, packages, no-go list.
- **Stats reminder:** when any platform stat is more than **30 days** old, show a banner: "Update your stats". An optional email reminder can be sent.

### 4.5 Demo / mockup pages

A general feature: a creator page can be marked as a **demo/mockup**. It is then private (unguessable link), `noindex`, shows an **"Unofficial mockup"** banner, and has the **brief form disabled**. The first one is **"Book Erin"** (see [DEMO_PAGES.md](DEMO_PAGES.md)).

## 5. Positioning and differentiators

Several tools already offer creator storefronts, packages and brief forms, for example **Passionfroot**, **Beacons** and **Collabstr**. A page alone does not stand out. Direct Deals' difference is:

1. **Gatekeeper AI screening** of every brief (brand legitimacy, budget fit, no-go conflicts, clarifying questions), so creators and agencies only spend time on serious, fitting requests.
2. **Agency approval flow**: agencies manage many creators and keep final approval, with a "Managed by {Agency}" badge on pages.
3. **A clear path into CreatorOps**: after MVP, accepted deals can move into CreatorOps for contracts, deliverables and reporting.

Pitch line: *"Your brand page that screens requests before they reach you, and keeps your agency in control."*

## 6. Product principles

- **Humans decide.** Gatekeeper scores and summarises; the creator or agency accepts or declines.
- **Honest data.** Show the "last updated" date. Never show guessed numbers.
- **Respect consent.** Demo pages about real people stay private and labelled until they agree.
- **Agency-friendly.** Never design a flow that cuts the agency out without the creator's choice.
- **Privacy by default.** Contact details move only after an Accept.
- **Small and modular.** Built to merge into CreatorOps later.

## 7. Success signals for the pilot (product usage, not financial)

- 2–3 pilot creators or one agency use their page for at least 2 weeks.
- Brands submit briefs through the page instead of email.
- Creators/agencies agree the Gatekeeper score and summary helped them decide faster.
- Stats get refreshed (fewer pages older than 30 days).
