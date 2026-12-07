import { describe, expect, it } from 'vitest';

import {
  canUsePlatformAdminCredentials,
  platformAdminPasswordMatches,
} from './admin-password';
import { parsePlatformAdminEmails } from './platform-admins';

describe('platformAdminPasswordMatches', () => {
  it('matches equal secrets', () => {
    expect(platformAdminPasswordMatches('correct-horse', 'correct-horse')).toBe(
      true,
    );
  });

  it('rejects different secrets and empty', () => {
    expect(platformAdminPasswordMatches('a', 'b')).toBe(false);
    expect(platformAdminPasswordMatches('', 'b')).toBe(false);
    expect(platformAdminPasswordMatches('a', '')).toBe(false);
  });
});

describe('canUsePlatformAdminCredentials', () => {
  const allowlist = parsePlatformAdminEmails('admin@example.com');

  it('allows allowlisted email with correct password', () => {
    expect(
      canUsePlatformAdminCredentials({
        email: 'Admin@example.com',
        password: 'secret-value',
        configuredPassword: 'secret-value',
        platformAdminEmails: allowlist,
        productIsPlatformAdmin: null,
      }),
    ).toBe(true);
  });

  it('allows existing product platform admin not on env allowlist', () => {
    expect(
      canUsePlatformAdminCredentials({
        email: 'ops@example.com',
        password: 'secret-value',
        configuredPassword: 'secret-value',
        platformAdminEmails: allowlist,
        productIsPlatformAdmin: true,
      }),
    ).toBe(true);
  });

  it('rejects non-admin email even with correct password', () => {
    expect(
      canUsePlatformAdminCredentials({
        email: 'creator@example.com',
        password: 'secret-value',
        configuredPassword: 'secret-value',
        platformAdminEmails: allowlist,
        productIsPlatformAdmin: false,
      }),
    ).toBe(false);
  });

  it('rejects wrong password', () => {
    expect(
      canUsePlatformAdminCredentials({
        email: 'admin@example.com',
        password: 'wrong',
        configuredPassword: 'secret-value',
        platformAdminEmails: allowlist,
        productIsPlatformAdmin: true,
      }),
    ).toBe(false);
  });

  it('rejects when password env empty', () => {
    expect(
      canUsePlatformAdminCredentials({
        email: 'admin@example.com',
        password: 'anything',
        configuredPassword: '',
        platformAdminEmails: allowlist,
        productIsPlatformAdmin: true,
      }),
    ).toBe(false);
  });
});
