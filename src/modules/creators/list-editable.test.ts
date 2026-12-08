import { describe, expect, it, vi } from 'vitest';

import type { ResolvedRoles } from '@/src/modules/auth/roles';

import { listEditableCreators } from './list-editable';

function roles(overrides: Partial<ResolvedRoles> = {}): ResolvedRoles {
  return {
    productUserId: 'u1',
    email: 'admin@example.com',
    name: 'Admin',
    isPlatformAdmin: false,
    ownedCreatorIds: [],
    agencyCreatorIds: [],
    agencyMemberships: [],
    ...overrides,
  };
}

describe('listEditableCreators', () => {
  it('does not list all creators for platform admins — only owned/agency', async () => {
    const where = vi.fn(() =>
      Promise.resolve([
        {
          id: 'c-own',
          displayName: 'Mine',
          handle: 'mine',
          visibility: 'live',
        },
      ]),
    );
    const from = vi.fn(() => ({ where }));
    const select = vi.fn(() => ({ from }));
    const db = { select } as never;

    const result = await listEditableCreators({
      db,
      roles: roles({
        isPlatformAdmin: true,
        ownedCreatorIds: ['c-own'],
        agencyCreatorIds: [],
      }),
    });

    expect(from).toHaveBeenCalled();
    expect(where).toHaveBeenCalled();
    expect(result.map((r) => r.id)).toEqual(['c-own']);
  });

  it('returns empty when admin owns nothing and has no agency roster', async () => {
    const select = vi.fn();
    const db = { select } as never;
    const result = await listEditableCreators({
      db,
      roles: roles({ isPlatformAdmin: true }),
    });
    expect(result).toEqual([]);
    expect(select).not.toHaveBeenCalled();
  });
});
