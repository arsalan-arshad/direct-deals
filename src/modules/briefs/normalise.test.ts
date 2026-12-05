import { describe, expect, it } from 'vitest';

import { normaliseHttpUrl } from './normalise';

describe('normaliseHttpUrl', () => {
  it('lowercases host and strips tracking params', () => {
    expect(
      normaliseHttpUrl('https://HarbourSwim.Example/path/?utm_source=x&keep=1'),
    ).toBe('https://harbourswim.example/path?keep=1');
  });

  it('rejects non-http schemes', () => {
    expect(normaliseHttpUrl('javascript:alert(1)')).toBeNull();
    expect(normaliseHttpUrl('not a url')).toBeNull();
  });
});
