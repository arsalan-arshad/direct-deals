/**
 * Pure transition rules for roster patch (mirrors roster.ts guards).
 * Kept unit-testable without a database.
 */
import { describe, expect, it } from 'vitest';

import type { ResolvedRoles } from '@/src/modules/auth/roles';

import {
  canManageAgencyTeam,
  canPatchAgencyCreatorLink,
} from './permissions';

function roles(partial: Partial<ResolvedRoles>): ResolvedRoles {
  return {
    productUserId: 'u1',
    email: 'user@example.com',
    name: 'User',
    isPlatformAdmin: false,
    ownedCreatorIds: [],
    agencyMemberships: [],
    agencyCreatorIds: [],
    ...partial,
  };
}

function canAcceptInvite(input: {
  roles: ResolvedRoles;
  agencyId: string;
  creatorId: string;
  currentStatus: 'invited' | 'active' | 'ended';
}): boolean {
  if (input.currentStatus !== 'invited') return false;
  if (!canPatchAgencyCreatorLink(input)) return false;
  const isOwner = input.roles.ownedCreatorIds.includes(input.creatorId);
  const isAgencyAdmin = canManageAgencyTeam(input.roles, input.agencyId);
  return isOwner || isAgencyAdmin || input.roles.isPlatformAdmin;
}

describe('roster accept rules', () => {
  it('lets creator owner accept an invite', () => {
    expect(
      canAcceptInvite({
        roles: roles({ ownedCreatorIds: ['c1'] }),
        agencyId: 'a1',
        creatorId: 'c1',
        currentStatus: 'invited',
      }),
    ).toBe(true);
  });

  it('lets agency admin activate a pending invite', () => {
    expect(
      canAcceptInvite({
        roles: roles({
          agencyMemberships: [{ agencyId: 'a1', role: 'admin' }],
        }),
        agencyId: 'a1',
        creatorId: 'c1',
        currentStatus: 'invited',
      }),
    ).toBe(true);
  });

  it('blocks plain agency members from accepting for a creator', () => {
    expect(
      canAcceptInvite({
        roles: roles({
          agencyMemberships: [{ agencyId: 'a1', role: 'member' }],
          agencyCreatorIds: ['c1'],
        }),
        agencyId: 'a1',
        creatorId: 'c1',
        currentStatus: 'invited',
      }),
    ).toBe(false);
  });

  it('blocks accept when link already ended', () => {
    expect(
      canAcceptInvite({
        roles: roles({ ownedCreatorIds: ['c1'] }),
        agencyId: 'a1',
        creatorId: 'c1',
        currentStatus: 'ended',
      }),
    ).toBe(false);
  });
});
