import { describe, expect, it } from 'vitest';

import { isPlatformAdminEmail, parsePlatformAdminEmails } from './platform-admins';

describe('parsePlatformAdminEmails', () => {
  it('parses comma-separated emails, normalised', () => {
    const set = parsePlatformAdminEmails(' Admin@Example.com , other@example.com ');
    expect(set.has('admin@example.com')).toBe(true);
    expect(set.has('other@example.com')).toBe(true);
    expect(set.size).toBe(2);
  });

  it('returns empty set for blank input', () => {
    expect(parsePlatformAdminEmails('').size).toBe(0);
    expect(parsePlatformAdminEmails(null).size).toBe(0);
    expect(parsePlatformAdminEmails(undefined).size).toBe(0);
  });
});

describe('isPlatformAdminEmail', () => {
  it('matches allowlist case-insensitively', () => {
    const set = parsePlatformAdminEmails('you@example.com');
    expect(isPlatformAdminEmail('YOU@example.com', set)).toBe(true);
    expect(isPlatformAdminEmail('nope@example.com', set)).toBe(false);
  });
});
