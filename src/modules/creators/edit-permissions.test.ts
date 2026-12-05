import { describe, expect, it } from 'vitest';

import type { ResolvedRoles } from '@/src/modules/auth/roles';

import {
  canChangeCreatorVisibility,
  canEditCreatorPage,
} from './edit-permissions';

function roles(partial: Partial<ResolvedRoles>): ResolvedRoles {
  return {
    productUserId: 'u1',
    email: 'alex@example.com',
    name: 'Alex',
    isPlatformAdmin: false,
    ownedCreatorIds: [],
    agencyMemberships: [],
    agencyCreatorIds: [],
    ...partial,
  };
}

describe('canEditCreatorPage', () => {
  it('allows owner', () => {
    expect(
      canEditCreatorPage({
        roles: roles({ ownedCreatorIds: ['c1'] }),
        creatorId: 'c1',
        agencyCanEdit: null,
      }),
    ).toEqual({ allowed: true });
  });

  it('allows agency when agency_can_edit is true', () => {
    expect(
      canEditCreatorPage({
        roles: roles({ agencyCreatorIds: ['c1'] }),
        creatorId: 'c1',
        agencyCanEdit: true,
      }),
    ).toEqual({ allowed: true });
  });

  it('blocks agency when agency_can_edit is false', () => {
    const r = canEditCreatorPage({
      roles: roles({ agencyCreatorIds: ['c1'] }),
      creatorId: 'c1',
      agencyCanEdit: false,
    });
    expect(r.allowed).toBe(false);
    expect(r.blockedReason).toMatch(/cannot edit/i);
  });

  it('allows platform admin', () => {
    expect(
      canEditCreatorPage({
        roles: roles({ isPlatformAdmin: true }),
        creatorId: 'c9',
        agencyCanEdit: null,
      }),
    ).toEqual({ allowed: true });
  });

  it('blocks unrelated users', () => {
    expect(
      canEditCreatorPage({
        roles: roles({}),
        creatorId: 'c1',
        agencyCanEdit: null,
      }).allowed,
    ).toBe(false);
  });
});

describe('canChangeCreatorVisibility', () => {
  it('is platform-admin only', () => {
    expect(canChangeCreatorVisibility(roles({ isPlatformAdmin: true }))).toBe(
      true,
    );
    expect(canChangeCreatorVisibility(roles({ ownedCreatorIds: ['c1'] }))).toBe(
      false,
    );
  });
});
