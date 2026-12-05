# Roadmap

Each later phase starts only after the MVP is live and pilots give feedback. Items are listed in rough priority; re-order with Arsalan.

## Phase 0: MVP (2 weeks)

Public creator page · brand brief form · Gatekeeper screening + clarifying questions · dashboard with Accept/Decline · emails · page editor + 30-day stats reminder · agency mode · demo/mockup pages (private, noindex).

Then: private "Book Erin" demo → 2–3 pilots (creators or one agency).

## Phase 1: Pilot feedback

- Tune screening prompts and rubric using anonymised pilot decisions (did humans agree with Gatekeeper?).
- Improve dashboard filters, sorting, and internal notes.
- Better stats entry (multiple platforms, engagement notes entered manually).
- Accessibility and performance pass.
- Optional: combined Reply-All intro email on Accept.

## Phase 2: Deals after acceptance (moves toward CreatorOps)

- Deal record created from an accepted brief.
- Deliverables checklist (for example "1 Reel", "3 Stories") with due dates.
- Content approval steps between brand and creator/agency.
- Campaign result reports (manual entry first).
- Calendar / availability on the creator page (for example season-based dates).

## Phase 3: Live stats

- Connect Instagram / TikTok / YouTube via **official** APIs so stats update automatically.
- Instagram Graph API needs a professional (business/creator) account and **Meta app review**, which takes time. Start the application early.
- Keep manual entry as fallback; always show "last updated".

## Phase 4: Contracts and payments

- Contracts / e-signature.
- Payments, deposits, escrow.
These need legal and trust work. Not before CreatorOps planning.

## Phase 5: Brand side

- Brand-side creator search / discovery.
- Brands saving shortlists.

## Phase 6: Merge into CreatorOps

- Move `src/modules/*` into CreatorOps as the **brand-deals** module.
- Shared users, agencies and auth across CreatorOps, NextPart and Direct Deals.
- Keep public page URLs working via redirects.

## Explicitly not planned for MVP

| Item | Why later |
|---|---|
| Live API stats | Meta app review and account requirements |
| Contracts | Needs templates and legal review |
| Payments / escrow | Needs payment provider setup and trust |
| Deliverables tracking, campaign reports | Belongs to CreatorOps deal flow |
| Brand marketplace | Needs enough creators first |
