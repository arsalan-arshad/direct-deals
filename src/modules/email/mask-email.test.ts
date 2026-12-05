import { describe, expect, it } from 'vitest';

import { maskEmail } from './mask-email';

describe('maskEmail', () => {
  it('masks local part', () => {
    expect(maskEmail('sam@harbourswim.example')).toBe('s***@harbourswim.example');
  });

  it('handles malformed input', () => {
    expect(maskEmail('nope')).toBe('***');
  });
});
