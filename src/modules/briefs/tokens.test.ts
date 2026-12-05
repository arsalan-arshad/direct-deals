import { describe, expect, it } from 'vitest';

import { generateStatusToken, hashStatusToken, statusTokenMatches } from './tokens';

describe('status tokens', () => {
  it('generates unique base64url tokens', () => {
    const a = generateStatusToken();
    const b = generateStatusToken();
    expect(a).not.toEqual(b);
    expect(a.length).toBeGreaterThanOrEqual(40);
  });

  it('hashes and matches timing-safe', () => {
    const raw = generateStatusToken();
    const hash = hashStatusToken(raw);
    expect(hash).toMatch(/^[a-f0-9]{64}$/);
    expect(statusTokenMatches(raw, hash)).toBe(true);
    expect(statusTokenMatches('wrong', hash)).toBe(false);
    expect(statusTokenMatches(raw, null)).toBe(false);
  });
});
