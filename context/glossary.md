# Glossary

| Term | Meaning in Direct Deals |
|---|---|
| **Direct Deals** | Working name of this product. |
| **Creator** | A person with an audience (influencer, presenter, athlete, artist) who has a public brand page. |
| **Agency** | A talent management agency that manages one or more creators (for example Atarimae, Tiddle, MVE, Outloud). Has team members. |
| **Brand** | A company that wants to work with a creator. Uses the public page and brief form without logging in. |
| **Brand page / public creator page** | The creator's public page at `/@handle`. |
| **Brief** | A brand's deal request: brand details, package, dates, budget range, product link, message. |
| **Package** | Something a creator offers, for example "1 Reel + 3 Stories", "Event hosting", "3-month ambassador". |
| **Display mode** | Package setting: show a "starting from" value or "Request a quote". |
| **Budget range** | A range label the brand picks in the brief form (configurable labels, plus "Prefer not to say"). |
| **Budget floor** | Internal minimum budget for a package, used only by Gatekeeper's budget-fit check. Never shown publicly. |
| **No-go categories** | Categories a creator won't work with (for example alcohol, gambling, crypto). |
| **Gatekeeper** | Arsalan's open-source (AGPL-3.0) AI front door that screens inbound requests. In Direct Deals, the screening module for briefs. |
| **Screening run** | One execution of Gatekeeper on a brief. Stored in `screening_runs`. |
| **Score** | Gatekeeper's 0–100 assessment of a brief. Advice only. |
| **Recommendation** | `strong`, `possible`, `weak`, `spam_suspected`, or `needs_review`. |
| **Summary** | One-line Gatekeeper summary for the dashboard, for example "Serious, fits, budget OK". |
| **Clarifying questions** | Up to 2 questions Gatekeeper asks the brand by email to improve screening. |
| **Status** | User-facing brief status: `new`, `accepted`, `declined`. |
| **Screening state** | Internal: `pending`, `running`, `awaiting_brand_answers`, `screened`, `needs_review`. |
| **Approval mode** | Who decides on briefs for an agency-managed creator: `creator`, `agency`, `either`. |
| **Intro email** | Emails sent on Accept that share contact details between brand and creator/agency. |
| **Demo / mockup page** | A private, noindex page labelled "Unofficial mockup" with the brief form disabled. |
| **"Book Erin"** | The first demo page, about Erin Holland (@erinvholland). Private until consent. |
| **Consent** | The real person's agreement for a page about them to be public. |
| **Not visible** | Display text for a stat that is unknown, unconfirmed or hidden. |
| **Last updated** | Date a stat was entered or confirmed. |
| **Stats reminder** | Banner/email when a visible stat is more than 30 days old. |
| **CreatorOps** | Arsalan's planned creator-operations product. Direct Deals merges into it later. |
| **NextPart** | Arsalan's app for ordered multi-part short-video series pages. Launched separately on 29 Nov 2026; will merge into CreatorOps. |
| **Magic link** | Passwordless email sign-in link (Auth.js). |
| **Token link** | Secret link for brands (status, clarification) or demos; stored hashed. |
