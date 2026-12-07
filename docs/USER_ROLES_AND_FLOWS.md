# User roles and flows

## 1. Roles

| Role | Login | Description |
|---|---|---|
| **Visitor / Brand** | No | Anyone viewing a public creator page. A brand submits a brief and tracks it through emailed secure links. |
| **Creator** | Magic link | Owns their public page (`creators.owner_user_id`). Edits the page, sees and decides on briefs unless the agency is set as approver. |
| **Agency member** | Magic link | Belongs to an agency (`agency_members`). Manages the pages of creators on the agency roster and sees their briefs. |
| **Agency admin** | Magic link | Agency member who can add/remove members and change the agency's approval setting. |
| **Platform admin** (Arsalan) | Email + password on `/admin` (`PLATFORM_ADMIN_PASSWORD`) + allowlist; magic link still works if allowlisted | Creates demo pages, records consent, supports pilots. Not a public-facing role. |

A person can be both a creator and an agency member (for example an agency founder who is also talent).

## 2. Permission matrix

| Action | Brand | Creator (own page) | Agency member (roster creator) | Agency admin |
|---|---|---|---|---|
| View public creator page | ✅ | ✅ | ✅ | ✅ |
| View private demo page | Only with demo link | ✅ | ✅ | ✅ |
| Submit a brief | ✅ (if form enabled) | ❌ on own page | ❌ | ❌ |
| Answer clarifying questions | ✅ (token link) | – | – | – |
| Edit page content (bio, stats, packages, no-go) | ❌ | ✅ | ✅ if `agency_can_edit` | ✅ |
| See briefs list | ❌ | ✅ own | ✅ roster | ✅ roster |
| See brand contact details | – | After Accept* | After Accept* | After Accept* |
| Accept / Decline brief | ❌ | ✅ if approver is creator or either | ✅ if approver is agency or either | ✅ |
| Manage agency members | ❌ | ❌ | ❌ | ✅ |
| Change demo/consent flags | ❌ | ❌ | ❌ | ❌ (platform admin only) |

\* "Approver" is controlled per creator–agency link by `approval_mode`: `creator`, `agency`, or `either` (default `either`). See [DATA_MODEL.md](DATA_MODEL.md).

## 3. Flow: brand sends a brief

```mermaid
sequenceDiagram
    autonumber
    actor B as Brand
    participant P as Creator page (/@handle)
    participant API as Route Handler
    participant DB as Postgres
    participant GK as Gatekeeper module
    participant LLM as LLM (Gemini → Groq)
    participant M as Email (Resend)
    participant D as Creator/Agency dashboard

    B->>P: Opens page, clicks "Send a brief"
    P->>B: Brief form
    B->>API: POST /api/briefs
    API->>API: Zod validate, honeypot, rate limit
    API->>API: Check page is live and briefs enabled (not demo)
    API->>DB: Insert brief (status = new, screening = pending)
    API->>M: "Your brief is under review" → Brand
    API-->>B: Confirmation + status link
    API->>GK: screen(brief)
    GK->>GK: Deterministic checks (website, email domain, no-go keywords, budget vs package)
    GK->>LLM: Screening prompt (JSON mode)
    LLM-->>GK: JSON result
    GK->>GK: Zod validate, post-checks, fallback if invalid
    GK->>DB: Store screening run (score, summary, checks, questions)
    alt Clarifying questions needed (max 2)
        GK->>M: Questions + secure answer link → Brand
        B->>API: POST answers
        API->>GK: Re-screen once with answers
        GK->>DB: Store second screening run
    end
    GK->>DB: screening_state = screened | needs_review
    API->>M: "New brief" notification → Creator (+ Agency if manages)
    D->>DB: Brief appears in list with score + summary
```

## 4. Flow: creator or agency decides

```mermaid
flowchart TD
    A[Brief in dashboard<br/>status: New] --> B{Who may decide?<br/>approval_mode}
    B -->|creator| C[Creator decides]
    B -->|agency| D[Agency decides]
    B -->|either| E[Creator or agency decides]
    C --> F{Decision}
    D --> F
    E --> F
    F -->|Accept| G[status = accepted<br/>record decided_by, decided_at]
    F -->|Decline| H[status = declined<br/>record decided_by, decided_at]
    G --> I[Intro email to Brand and Creator/Agency<br/>shares contact details both ways]
    H --> J[Polite decline email to Brand<br/>no internal notes, no screening details]
    I --> K[Audit event written]
    J --> K
```

**If the creator and agency disagree:** MVP keeps it simple. The side that is not the approver can leave an internal note but cannot change the decision. Re-opening a decided brief is an admin-only action and is logged.

## 5. Flow: brief lifecycle (state machine)

The dashboard shows the user-facing **status**: `new`, `accepted`, `declined`. Screening progress is a separate field, **screening_state**, so the simple three statuses stay stable.

```mermaid
stateDiagram-v2
    [*] --> submitted: Brand submits
    submitted --> screening: Gatekeeper starts
    screening --> awaiting_brand_answers: 1–2 clarifying questions
    awaiting_brand_answers --> screening: Brand answers (re-screen once)
    awaiting_brand_answers --> screened: No answer after 7 days (screen with what we have)
    screening --> screened: Valid result
    screening --> needs_review: LLM failed / invalid output
    screened --> [*]
    needs_review --> [*]

    state "status (user-facing)" as S {
        [*] --> new
        new --> accepted: Accept
        new --> declined: Decline
    }
```

Rules:
- `status` is always `new` until a human decides.
- Clarifying questions are asked **at most once** per brief, and **at most 2 questions**.
- If the LLM fails, `screening_state = needs_review`; the brief still reaches the dashboard with "Screening unavailable".

## 6. Flow: agency manages creators

```mermaid
flowchart LR
    subgraph Agency["Agency (e.g. Atarimae)"]
        AM1[Agency admin]
        AM2[Agency member]
    end
    AM1 --> R[Roster]
    AM2 --> R
    R --> C1[Creator A page]
    R --> C2[Creator B page]
    R --> C3[Creator C page]
    C1 --> I[Agency briefs inbox]
    C2 --> I
    C3 --> I
    C1 -. "Managed by {Agency}" badge .-> PUB[Public page]
```

- An agency links a creator to its roster by invite; the creator accepts the link (a creator without a login yet is linked by the platform admin for pilots).
- The creator can end the agency link. History stays in the audit log.

## 7. Flow: page editor and stats reminder

```mermaid
flowchart TD
    E[Editor opens page editor] --> S[Edits bio / stats / packages / no-go]
    S --> V{Valid?}
    V -->|no| E
    V -->|yes| P[Save → public page updated]
    P --> T{Any stat older than 30 days?}
    T -->|yes| R["Show banner: 'Update your stats'<br/>optional weekly email reminder"]
    T -->|no| OK[No banner]
    R --> U[Editor updates stat → stat_updated_at = now]
```

## 8. Flow: demo/mockup page

```mermaid
flowchart TD
    V[Visitor opens /demo/slug?t=token] --> K{Token valid?}
    K -->|no| N[404]
    K -->|yes| D[Render page with 'Unofficial mockup' banner<br/>noindex, nofollow meta + X-Robots-Tag]
    D --> F{Brief form}
    F --> X[Disabled: 'This is a private mockup. Briefs are not accepted.']
    D --> C{Creator consent granted<br/>and recorded?}
    C -->|yes: platform admin changes flags| L[Can become a live public page]
    C -->|no| D
```

Details: [DEMO_PAGES.md](DEMO_PAGES.md).
