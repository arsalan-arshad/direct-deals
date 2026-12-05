import { describe, expect, it } from 'vitest';

import { scoreBand, scoreBandLabel, screeningStateBadge } from './score-band';

describe('scoreBand', () => {
  it('maps bands per SCREENS', () => {
    expect(scoreBand(82)).toBe('strong');
    expect(scoreBand(50)).toBe('possible');
    expect(scoreBand(41)).toBe('weak');
    expect(scoreBand(null)).toBe('unavailable');
    expect(scoreBandLabel('strong')).toBe('Strong');
  });
});

describe('screeningStateBadge', () => {
  it('labels pending / clarify / needs_review', () => {
    expect(screeningStateBadge('pending')?.label).toBe('Screening…');
    expect(screeningStateBadge('awaiting_brand_answers')?.label).toMatch(
      /Awaiting/,
    );
    expect(screeningStateBadge('needs_review')?.label).toMatch(/unavailable/i);
    expect(screeningStateBadge('screened')).toBeNull();
  });
});
