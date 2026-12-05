import { describe, expect, it } from 'vitest';

import { brandStatusLabel, toBrandStatus } from './status';

describe('brand status mapping', () => {
  it('maps internal statuses to brand-safe values', () => {
    expect(toBrandStatus('new')).toBe('under_review');
    expect(toBrandStatus('accepted')).toBe('accepted');
    expect(toBrandStatus('declined')).toBe('declined');
  });

  it('labels brand statuses without Gatekeeper wording', () => {
    expect(brandStatusLabel('under_review')).toBe('Under review');
    expect(brandStatusLabel('accepted')).toBe('Accepted');
    expect(brandStatusLabel('declined')).toBe('Declined');
  });
});
