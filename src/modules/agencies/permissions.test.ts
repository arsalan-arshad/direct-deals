import { describe, expect, it } from 'vitest';

import type { ResolvedRoles } from '@/src/modules/auth/roles';

import {
  agencyAccessFor,
  canManageAgencyTeam,
  canPatchAgencyCreatorLink,
  canViewAgency,
} from './permissions';

function roles(partial: Partial<ResolvedRoles>): ResolvedRoles {
  return {
    productUserId: 'u1',
    email: 'admin@example.com',
    name: 'Admin',
    isPlatformAdmin: false,
    ownedCreatorIds: [],
    agencyMemberships: [],
    agencyCreatorIds: [],
    ...partial,
  };
}

describe('agencyAccessFor', () => {
  it('treats platform admin as agency admin', () => {
    expect(agencyAccessFor(roles({ isPlatformAdmin: true }), 'a1')).toEqual({
      isMember: true,
      isAdmin: true,
      role: 'admin',
    });
  });

  it('resolves member vs admin', () => {
    const member = roles({
      agencyMemberships: [{ agencyId: 'a1', role: 'member' }],
    });
    expect(agencyAccessFor(member, 'a1')).toEqual({
      isMember: true,
      isAdmin: false,
      role: 'member',
    });

    const admin = roles({
      agencyMemberships: [{ agencyId: 'a1', role: 'admin' }],
    });
    expect(agencyAccessFor(admin, 'a1').isAdmin).toBe(true);
    expect(agencyAccessFor(admin, 'a2').isMember).toBe(false);
  });
});

describe('canManageAgencyTeam', () => {
  it('allows only agency admin / platform admin', () => {
    expect(
      canManageAgencyTeam(
        roles({ agencyMemberships: [{ agencyId: 'a1', role: 'admin' }] }),
        'a1',
      ),
    ).toBe(true);
    expect(
      canManageAgencyTeam(
        roles({ agencyMemberships: [{ agencyId: 'a1', role: 'member' }] }),
        'a1',
      ),
    ).toBe(false);
  });
});

describe('canViewAgency', () => {
  it('allows any member', () => {
    expect(
      canViewAgency(
        roles({ agencyMemberships: [{ agencyId: 'a1', role: 'member' }] }),
        'a1',
      ),
    ).toBe(true);
  });
});

describe('canPatchAgencyCreatorLink', () => {
  it('allows agency admin, creator owner, platform admin', () => {
    expect(
      canPatchAgencyCreatorLink({
        roles: roles({
          agencyMemberships: [{ agencyId: 'a1', role: 'admin' }],
        }),
        agencyId: 'a1',
        creatorId: 'c1',
      }),
    ).toBe(true);

    expect(
      canPatchAgencyCreatorLink({
        roles: roles({ ownedCreatorIds: ['c1'] }),
        agencyId: 'a1',
        creatorId: 'c1',
      }),
    ).toBe(true);

    expect(
      canPatchAgencyCreatorLink({
        roles: roles({
          agencyMemberships: [{ agencyId: 'a1', role: 'member' }],
        }),
        agencyId: 'a1',
        creatorId: 'c1',
      }),
    ).toBe(false);

    expect(
      canPatchAgencyCreatorLink({
        roles: roles({ isPlatformAdmin: true }),
        agencyId: 'a1',
        creatorId: 'c9',
      }),
    ).toBe(true);
  });
});
