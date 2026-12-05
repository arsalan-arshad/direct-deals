import { describe, expect, it } from 'vitest';

import type { ResolvedRoles } from '@/src/modules/auth/roles';

import { needsOnboarding } from './needs-onboarding';

function roles(partial: Partial<ResolvedRoles>): ResolvedRoles {
  return {
    productUserId: 'u1',
    email: 'user@example.com',
    name: null,
    isPlatformAdmin: false,
    ownedCreatorIds: [],
    agencyMemberships: [],
    agencyCreatorIds: [],
    ...partial,
  };
}

describe('needsOnboarding', () => {
  it('requires onboarding when roles are missing', () => {
    expect(needsOnboarding(null)).toBe(true);
    expect(needsOnboarding(undefined)).toBe(true);
  });

  it('requires onboarding for a bare product user', () => {
    expect(needsOnboarding(roles({}))).toBe(true);
  });

  it('skips when user owns a creator page', () => {
    expect(needsOnboarding(roles({ ownedCreatorIds: ['c1'] }))).toBe(false);
  });

  it('skips when user is an agency member', () => {
    expect(
      needsOnboarding(
        roles({ agencyMemberships: [{ agencyId: 'a1', role: 'member' }] }),
      ),
    ).toBe(false);
  });

  it('skips platform admins', () => {
    expect(needsOnboarding(roles({ isPlatformAdmin: true }))).toBe(false);
  });
});
