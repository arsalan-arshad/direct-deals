import { describe, expect, it } from 'vitest';

import { nextDecisionStatus } from './decision';

describe('nextDecisionStatus', () => {
  it('allows accept/decline from new', () => {
    expect(nextDecisionStatus('new', 'accepted')).toEqual({
      ok: true,
      status: 'accepted',
    });
    expect(nextDecisionStatus('new', 'declined')).toEqual({
      ok: true,
      status: 'declined',
    });
  });

  it('is idempotent for already-decided briefs', () => {
    expect(nextDecisionStatus('accepted', 'accepted')).toEqual({
      ok: false,
      code: 'already_decided',
    });
    expect(nextDecisionStatus('declined', 'accepted')).toEqual({
      ok: false,
      code: 'already_decided',
    });
    expect(nextDecisionStatus('accepted', 'declined')).toEqual({
      ok: false,
      code: 'already_decided',
    });
  });
});
