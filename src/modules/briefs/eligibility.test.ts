import { describe, expect, it } from 'vitest';

import { evaluateBriefEligibility } from './eligibility';

describe('evaluateBriefEligibility', () => {
  const base = { creatorId: '00000000-0000-4000-8000-000000000001', handle: 'alexsample' };

  it('allows live + briefs enabled', () => {
    expect(
      evaluateBriefEligibility({
        ...base,
        visibility: 'live',
        briefsEnabled: true,
      }),
    ).toEqual({
      ok: true,
      creatorId: base.creatorId,
      handle: base.handle,
      currency: 'AUD',
    });
  });

  it('normalises page currency when provided', () => {
    expect(
      evaluateBriefEligibility({
        ...base,
        visibility: 'live',
        briefsEnabled: true,
        currency: 'usd',
      }),
    ).toEqual({
      ok: true,
      creatorId: base.creatorId,
      handle: base.handle,
      currency: 'USD',
    });
  });

  it('rejects demo_private even if briefs flag were true', () => {
    expect(
      evaluateBriefEligibility({
        ...base,
        handle: 'erinvholland',
        visibility: 'demo_private',
        briefsEnabled: true,
      }),
    ).toEqual({ ok: false, code: 'briefs_disabled' });
  });

  it('rejects when briefs_enabled is false on an approved page', () => {
    expect(
      evaluateBriefEligibility({
        ...base,
        visibility: 'live',
        briefsEnabled: false,
      }),
    ).toEqual({ ok: false, code: 'briefs_disabled' });
  });

  it('rejects pending_review as creator_not_found', () => {
    expect(
      evaluateBriefEligibility({
        ...base,
        visibility: 'pending_review',
        briefsEnabled: true,
      }),
    ).toEqual({ ok: false, code: 'creator_not_found' });
  });

  it('rejects draft / unpublished as creator_not_found', () => {
    expect(
      evaluateBriefEligibility({
        ...base,
        visibility: 'draft',
        briefsEnabled: true,
      }),
    ).toEqual({ ok: false, code: 'creator_not_found' });
  });
});
