# Emails

Provider: **Resend**. Module: `src/modules/email/` with a `Mailer` interface so tests use a fake mailer and dev logs to the console when `RESEND_API_KEY` is empty.

Sender: `Direct Deals <noreply@deals.arsalandev.studio>` (verify the domain or subdomain in Resend first; see `.env.example`).

## 1. Email list

| # | Type (`email_type`) | To | Trigger | Contains contact details? |
|---|---|---|---|---|
| E1 | `auth_magic_link` | Creator / agency member | Sign-in request | Own email only |
| E2 | `brand_under_review` | Brand | Brief submitted | – |
| E3 | `brand_clarification` | Brand | Gatekeeper suggests 1–2 questions | – |
| E4 | `creator_new_brief` | Creator owner | Screening finished (or `needs_review`) | **No** brand contact details |
| E5 | `agency_new_brief` | Agency members (active link) | Same as E4 | **No** brand contact details |
| E6 | `intro_accepted_brand` | Brand | Brief accepted | Creator/agency contact email |
| E7 | `intro_accepted_creator` | Creator (+ agency contacts) | Brief accepted | Brand contact name + email |
| E8 | `brand_declined` | Brand | Brief declined | – |
| E9 | `stats_reminder` | Creator / agency editors | A visible stat > 30 days old (at most weekly; cron or admin) | – |
| E10 | `agency_invite` / `creator_link_invite` | Invitee | Admin invites member / links creator | – |
| E11 | `welcome` | New product user | First Auth.js user creation / product link | – |
| E12 | `page_approved` | Creator owner | Admin approves `pending_review` page | – |
| E13 | `page_rejected` | Creator owner | Admin rejects page (includes reason) | – |

### Cron (E9 weekly)

`POST /api/cron/stats-reminders` with `Authorization: Bearer $CRON_SECRET`. Scans live/unlisted creators and calls `sendStatsReminder` (ledger-idempotent, at most weekly per creator+recipient). Empty `CRON_SECRET` → `503`.

**Railway (production):** service `stats-reminders-cron` (image `curlimages/curl`) with cron schedule **`0 9 * * 1`** (**UTC** — Mondays 09:00; Asia/Karachi 14:00). Start command curls the public URL with the Bearer secret. Setup notes: [RAILWAY_DEPLOY.md](RAILWAY_DEPLOY.md) § Cron.

## 2. Rules

- **Idempotent:** claim `(brief_id, email_type, recipient_hash)` in `outbound_emails` before sending. Creator-scoped types (`page_approved`, `page_rejected`, invites, welcome, stats_reminder) claim on `(creator_id, email_type, recipient_hash)` with `brief_id` null. Double-click Approve/Reject must not double-send; suspend clears prior `page_approved` ledger rows so a later re-approve can send again.
- **Suppressions:** never send to addresses in `email_suppressions` (except auth magic links, which follow Auth.js behaviour). Populate via `POST /api/webhooks/resend` (Resend bounce/complaint events); store **peppered email hashes** only. Requires `RESEND_WEBHOOK_SECRET` from the Resend webhook details page (`whsec_…`) — do not invent.
- **No PII in logs.** Log email type, brief id, provider message id, and masked recipient (`maskEmail`) only. On send failure, store `outbound_emails.provider_error_code` (Resend HTTP status + error `name`, e.g. `resend_http_422_validation_error`) — never the recipient address. Admin `/admin/emails` shows that code on failed rows.
- **Test recipients:** do not use `@example.com` / `@test.com` against Resend — they return **422** `validation_error`. Prefer `delivered@resend.dev` or a real address you control.
- **Brand-safe wording:** brands never see Gatekeeper scores, checks, no-go matches or internal notes.
- **Demo pages:** no email is ever sent about a demo page's mock briefs (demo pages cannot receive briefs).
- **Dev/agents:** never send real email to real people. Use console logging or Resend test addresses. Any real outreach is Arsalan's decision.
- Plain-text alternative for every email. Keep HTML simple (single column, inline CSS).

## 3. Templates

Placeholders use `{curly_braces}`. Escape all dynamic values in HTML.

### E1. Magic link (Auth.js)

**Subject:** `Sign in to Direct Deals`

```text
Hi,

Click the link below to sign in to Direct Deals:
{magicLinkUrl}

This link expires in {expiryMinutes} minutes. If you didn't request it, you can ignore this email.

Direct Deals
```

### E2. Brand: brief under review

**Subject:** `Your brief to {creatorDisplayName} is under review`

```text
Hi {contactName},

Thanks for sending a brief to {creatorDisplayName}. Your brief is under review.

If we need a little more detail, we'll email you 1–2 short questions.

You can check the status of your brief here:
{statusUrl}

We only share your contact details with {creatorDisplayName}{agencySuffix} if the brief is accepted.

Direct Deals
```

`{agencySuffix}` = ` and {agencyName}` when an agency manages the creator, otherwise empty.

### E3. Brand: clarifying questions

**Subject:** `A couple of quick questions about your brief to {creatorDisplayName}`

```text
Hi {contactName},

Thanks again for your brief to {creatorDisplayName}. To help them review it, could you answer
{questionCount} short question(s)?

1. {question1}
2. {question2}

Answer here (link valid for 7 days):
{clarifyUrl}

Direct Deals
```

### E4 / E5. Creator / agency: new brief

**Subject:** `New brief from {brandName} for {creatorDisplayName}`

```text
Hi {recipientName},

A new brief has arrived for {creatorDisplayName}.

Brand:        {brandName}
Website:      {brandWebsiteUrl}
Package:      {packageTitleOrNotSure}
Dates:        {campaignDatesOrFlexible}
Budget range: {budgetRangeLabel}

Gatekeeper:   {scoreOrUnavailable} · {summary}
{flagsLine}

Open the brief:
{dashboardBriefUrl}

Contact details are shared with both sides only after you accept.

Direct Deals
```

`{flagsLine}` example: `Flags: no-go conflict (alcohol)` or empty.

### E6. Brand: accepted (intro)

**Subject:** `{creatorDisplayName} accepted your brief`

```text
Hi {contactName},

Good news: {creatorDisplayName}{agencySuffix} accepted your brief.

You can continue the conversation directly with:
{creatorOrAgencyContactName} · {creatorOrAgencyContactEmail}

Brief summary
Package: {packageTitleOrNotSure}
Dates:   {campaignDatesOrFlexible}

Direct Deals
```

### E7. Creator / agency: accepted (intro)

**Subject:** `You accepted {brandName}'s brief: contact details`

```text
Hi {recipientName},

You accepted a brief from {brandName}. Here are their contact details so you can continue directly:

{contactName} · {contactEmail}
Website: {brandWebsiteUrl}

Brief summary
Package:      {packageTitleOrNotSure}
Dates:        {campaignDatesOrFlexible}
Budget range: {budgetRangeLabel}

Direct Deals
```

Optional later: one combined Reply-All intro email (as Gatekeeper does for intros). MVP sends E6 and E7 separately to avoid leaking addresses before acceptance logic is proven.

### E8. Brand: declined (polite)

**Subject:** `Update on your brief to {creatorDisplayName}`

```text
Hi {contactName},

Thank you for your interest in working with {creatorDisplayName}. After reviewing your brief,
they're not able to move forward with it at this time.

We appreciate you reaching out and wish you all the best with your campaign.

Direct Deals
```

No reasons, scores or no-go details in the decline email.

### E9. Stats reminder

**Subject:** `Update your stats on Direct Deals`

```text
Hi {recipientName},

Some stats on {creatorDisplayName}'s page were last updated on {oldestStatDate}, more than 30 days ago.
Keeping them current helps brands trust the page.

Update stats:
{editorStatsUrl}

Direct Deals
```

### E10. Invites

**Subject:** `{inviterName} invited you to {agencyName} on Direct Deals`

```text
Hi,

{inviterName} invited you to join {agencyName} on Direct Deals.
Accept the invite:
{inviteUrl}

Direct Deals
```

## 4. Implementation notes

- Templates as typed functions returning `{ subject, html, text }`.
- Snapshot-test rendered text for each template with fictional data.
- Footer: product name + link to privacy page. Add unsubscribe only for non-transactional emails (stats reminders) if they become recurring.

### HTML layout (all templates)

Shared shell: `src/modules/email/templates/layout.ts` (`wrapTransactionalEmail`).

- **Single column**, fluid width, **max 600px**, table + **inline CSS** only (Resend / Gmail / Apple Mail / Outlook-friendly).
- Brand tokens from `assets/tokens.css` as hex: ink `#1F2A44`, accent `#E8743B`, paper `#F6F4EF`, surface `#FFFFFF`, border `#E3E0D8`, muted `#6B7280`.
- Accent bar + wordmark header (“Direct **Deals**”), white card on paper canvas, privacy footer (`{origin}/privacy`, origin from a CTA/status URL hint or `https://deals.arsalandev.studio`).
- Primary actions use a bulletproof table **CTA button** plus a plain URL fallback for copy-paste / text-only clients.
- System font stack (no webfonts — unreliable in email). Hidden **preheader** for inbox preview.
- Escape every dynamic value; never put Gatekeeper internals or pre-Accept contacts in brand-facing HTML.
