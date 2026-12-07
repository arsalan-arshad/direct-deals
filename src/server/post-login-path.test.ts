import { describe, expect, it } from 'vitest';

import type { ResolvedRoles } from '@/src/modules/auth';

import { postLoginPath, safeInternalNextPath } from './post-login-path';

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

describe('safeInternalNextPath', () => {
  it('allows relative app paths only', () => {
    expect(safeInternalNextPath('/dashboard')).toBe('/dashboard');
    expect(safeInternalNextPath('/admin/pages')).toBe('/admin/pages');
    expect(safeInternalNextPath('https://evil.example')).toBeNull();
    expect(safeInternalNextPath('//evil.example')).toBeNull();
    expect(safeInternalNextPath('\\evil')).toBeNull();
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
});
