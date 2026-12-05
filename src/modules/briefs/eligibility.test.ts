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
    ).toEqual({ ok: true, creatorId: base.creatorId, handle: base.handle });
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

  it('rejects when briefs_enabled is false', () => {
    expect(
      evaluateBriefEligibility({
        ...base,
        visibility: 'live',
        briefsEnabled: false,
      }),
    ).toEqual({ ok: false, code: 'briefs_disabled' });
  });

  it('rejects draft and unknown visibility', () => {
    expect(
      evaluateBriefEligibility({
        ...base,
        visibility: 'draft',
        briefsEnabled: true,
      }),
    ).toEqual({ ok: false, code: 'briefs_disabled' });
  });
});
