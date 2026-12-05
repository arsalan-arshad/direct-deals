import { describe, expect, it } from 'vitest';

import {
  demoTokenMatches,
  generateDemoToken,
  hashDemoToken,
} from './tokens';

describe('demo tokens', () => {
  it('generates unguessable base64url tokens', () => {
    const a = generateDemoToken();
    const b = generateDemoToken();
    expect(a).not.toEqual(b);
    expect(a.length).toBeGreaterThanOrEqual(40);
    expect(a).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it('hashes deterministically and matches timing-safe', () => {
    const raw = 'dev-only-jordan-demo-token-not-for-prod';
    const hash = hashDemoToken(raw);
    expect(hash).toMatch(/^[a-f0-9]{64}$/);
    expect(demoTokenMatches(raw, hash)).toBe(true);
    expect(demoTokenMatches('wrong-token', hash)).toBe(false);
    expect(demoTokenMatches(raw, null)).toBe(false);
    expect(demoTokenMatches(raw, 'not-hex')).toBe(false);
  });
});
