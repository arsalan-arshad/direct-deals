import { describe, expect, it } from 'vitest';

import type { ResolvedRoles } from '@/src/modules/auth/roles';

import {
  canDecideBrief,
  canViewCreatorBriefs,
  resolveDeciderRole,
  visibleCreatorIdsForUser,
} from './permissions';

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

describe('visibleCreatorIdsForUser', () => {
  it('unions owned and agency roster', () => {
    const v = visibleCreatorIdsForUser(
      roles({
        ownedCreatorIds: ['c1'],
        agencyCreatorIds: ['c2', 'c1'],
      }),
    );
    expect(v.seeAll).toBe(false);
    expect(v.creatorIds.sort()).toEqual(['c1', 'c2']);
  });

  it('does not grant seeAll to platform admin (admins use /admin/briefs)', () => {
    const v = visibleCreatorIdsForUser(
      roles({ isPlatformAdmin: true, ownedCreatorIds: ['c1'] }),
    );
    expect(v.seeAll).toBe(false);
    expect(v.creatorIds).toEqual(['c1']);
  });
});

describe('canViewCreatorBriefs', () => {
  it('allows owner and agency member; not bare platform admin', () => {
    expect(
      canViewCreatorBriefs(roles({ ownedCreatorIds: ['c1'] }), 'c1'),
    ).toBe(true);
    expect(
      canViewCreatorBriefs(roles({ agencyCreatorIds: ['c1'] }), 'c1'),
    ).toBe(true);
    expect(
      canViewCreatorBriefs(roles({ isPlatformAdmin: true }), 'c9'),
    ).toBe(false);
    expect(canViewCreatorBriefs(roles({}), 'c1')).toBe(false);
  });
});

describe('canDecideBrief', () => {
  it('owner decides when no agency link', () => {
    expect(
      canDecideBrief({
        roles: roles({ ownedCreatorIds: ['c1'] }),
        creatorId: 'c1',
        approvalMode: null,
      }),
    ).toEqual({ allowed: true, decidedByRole: 'creator' });
  });

  it('enforces approval_mode=agency', () => {
    const ownerBlocked = canDecideBrief({
      roles: roles({ ownedCreatorIds: ['c1'] }),
      creatorId: 'c1',
      approvalMode: 'agency',
    });
    expect(ownerBlocked.allowed).toBe(false);
    expect(ownerBlocked.blockedReason).toMatch(/agency/i);

    expect(
      canDecideBrief({
        roles: roles({ agencyCreatorIds: ['c1'] }),
        creatorId: 'c1',
        approvalMode: 'agency',
      }),
    ).toEqual({ allowed: true, decidedByRole: 'agency' });
  });

  it('enforces approval_mode=creator', () => {
    const agencyBlocked = canDecideBrief({
      roles: roles({ agencyCreatorIds: ['c1'] }),
      creatorId: 'c1',
      approvalMode: 'creator',
    });
    expect(agencyBlocked.allowed).toBe(false);
    expect(agencyBlocked.blockedReason).toMatch(/creator/i);
  });

  it('allows either side when approval_mode=either', () => {
    expect(
      canDecideBrief({
        roles: roles({ ownedCreatorIds: ['c1'] }),
        creatorId: 'c1',
        approvalMode: 'either',
      }).allowed,
    ).toBe(true);
    expect(
      canDecideBrief({
        roles: roles({ agencyCreatorIds: ['c1'] }),
        creatorId: 'c1',
        approvalMode: 'either',
      }).allowed,
    ).toBe(true);
  });

  it('platform admin always may decide', () => {
    expect(
      canDecideBrief({
        roles: roles({ isPlatformAdmin: true }),
        creatorId: 'c1',
        approvalMode: 'creator',
      }),
    ).toEqual({ allowed: true, decidedByRole: 'admin' });
  });
});

describe('resolveDeciderRole', () => {
  it('honours preferRole=agency under either when member', () => {
    const r = resolveDeciderRole({
      roles: roles({
        ownedCreatorIds: ['c1'],
        agencyCreatorIds: ['c1'],
      }),
      creatorId: 'c1',
      approvalMode: 'either',
      preferRole: 'agency',
    });
    expect(r).toEqual({ allowed: true, decidedByRole: 'agency' });
  });
});
