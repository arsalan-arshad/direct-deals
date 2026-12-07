import { describe, expect, it } from 'vitest';

import type { ResolvedRoles } from '@/src/modules/auth';

import { postLoginPath, safeNext } from './post-login-path';

function roles(partial: Partial<ResolvedRoles>): ResolvedRoles {
  return {
    productUserId: 'u1',
    email: 'u@example.com',
    name: null,
    isPlatformAdmin: false,
    ownedCreatorIds: [],
    agencyMemberships: [],
    agencyCreatorIds: [],
    ...partial,
  };
}

describe('safeNext', () => {
  it('allows relative app paths only', () => {
    expect(safeNext('/dashboard')).toBe('/dashboard');
    expect(safeNext('/admin/pages')).toBe('/admin/pages');
    expect(safeNext('/dashboard/agency')).toBe('/dashboard/agency');
    expect(safeNext('/onboarding')).toBe('/onboarding');
  });

  it('rejects absolute URLs and protocol-relative paths', () => {
    expect(safeNext('https://evil.example')).toBeNull();
    expect(safeNext('http://evil.example/x')).toBeNull();
    expect(safeNext('//evil.example')).toBeNull();
    expect(safeNext('javascript:alert(1)')).toBeNull();
  });

  it('rejects backslash and encoded slash/backslash variants', () => {
    expect(safeNext('\\evil')).toBeNull();
    expect(safeNext('/\\evil')).toBeNull();
    expect(safeNext('/%2F%2Fevil.example')).toBeNull();
    expect(safeNext('/%2f%2fevil.example')).toBeNull();
    expect(safeNext('/%5C%5Cevil.example')).toBeNull();
    expect(safeNext('/%5cevil')).toBeNull();
  });

  it('rejects after decode when path becomes protocol-relative', () => {
    // Single-decoded // already caught; double-encoded //evil
    expect(safeNext('/%252F%252Fevil.example')).toBeNull();
  });

  it('returns null for empty / missing', () => {
    expect(safeNext(null)).toBeNull();
    expect(safeNext(undefined)).toBeNull();
    expect(safeNext('')).toBeNull();
    expect(safeNext('   ')).toBeNull();
    expect(safeNext('dashboard')).toBeNull();
  });
});

describe('postLoginPath', () => {
  it('sends platform admins to /admin by default', () => {
    expect(
      postLoginPath({
        isPlatformAdmin: true,
        roles: roles({ isPlatformAdmin: true }),
      }),
    ).toBe('/admin');
  });

  it('honours /admin next for admins', () => {
    expect(
      postLoginPath({
        isPlatformAdmin: true,
        roles: roles({ isPlatformAdmin: true }),
        next: '/admin/emails',
      }),
    ).toBe('/admin/emails');
  });

  it('sends users needing onboarding to /onboarding', () => {
    expect(
      postLoginPath({
        isPlatformAdmin: false,
        roles: roles({}),
        next: '/dashboard',
      }),
    ).toBe('/onboarding');
  });

  it('sends established users to next or dashboard', () => {
    expect(
      postLoginPath({
        isPlatformAdmin: false,
        roles: roles({ ownedCreatorIds: ['c1'] }),
        next: '/dashboard/briefs/x',
      }),
    ).toBe('/dashboard/briefs/x');
    expect(
      postLoginPath({
        isPlatformAdmin: false,
        roles: roles({ ownedCreatorIds: ['c1'] }),
      }),
    ).toBe('/dashboard');
  });

  it('ignores unsafe next and falls through', () => {
    expect(
      postLoginPath({
        isPlatformAdmin: false,
        roles: roles({ ownedCreatorIds: ['c1'] }),
        next: '//evil.example',
      }),
    ).toBe('/dashboard');
  });
});
