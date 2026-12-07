import { describe, expect, it, vi } from 'vitest';

import type { ResolvedRoles } from '@/src/modules/auth/roles';

import { getCreatorEditor } from './get-editor';

function roles(partial: Partial<ResolvedRoles> = {}): ResolvedRoles {
  return {
    productUserId: 'u1',
    email: 'alex@example.com',
    name: 'Alex',
    isPlatformAdmin: false,
    ownedCreatorIds: ['c1'],
    agencyMemberships: [],
    agencyCreatorIds: [],
    ...partial,
  };
}

describe('getCreatorEditor', () => {
  it('returns unavailable when the creators select hits a missing column', async () => {
    const missingColumn = Object.assign(
      new Error('Failed query: select "niche" from "creators"'),
      {
        cause: Object.assign(new Error('column "niche" does not exist'), {
          code: '42703',
        }),
      },
    );

    const db = {
      select: vi.fn(() => ({
        from: vi.fn(() => ({
          where: vi.fn(() => ({
            limit: vi.fn(async () => {
              throw missingColumn;
            }),
          })),
        })),
      })),
    };

    const result = await getCreatorEditor({
      db: db as never,
      roles: roles(),
      creatorId: 'c1',
      staleAfterDays: 30,
    });

    expect(result).toEqual({ ok: false, code: 'unavailable' });
  });
});
