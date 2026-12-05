import { describe, expect, it, vi } from 'vitest';

import { canEmailSignIn } from './invite';
import { parsePlatformAdminEmails } from './platform-admins';

function mockDb(existingEmails: string[]) {
  return {
    select: () => ({
      from: () => ({
        where: () => ({
          limit: async () => {
            // The real query filters by email; tests pass through the email via where.
            // We approximate: if any seeded email exists, return a row when invited.
            return existingEmails.length > 0 ? [{ id: 'user-1' }] : [];
          },
        }),
      }),
    }),
  };
}

describe('canEmailSignIn', () => {
  it('allows platform admin emails even when invite-only and not in users', async () => {
    const db = mockDb([]) as never;
    const ok = await canEmailSignIn(db, 'admin@example.com', {
      inviteOnly: true,
      platformAdminEmails: parsePlatformAdminEmails('admin@example.com'),
    });
    expect(ok).toBe(true);
  });

  it('allows existing product users when invite-only', async () => {
    const db = {
      select: vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue([{ id: 'u1', disabledAt: null }]),
          }),
        }),
      }),
    } as never;

    const ok = await canEmailSignIn(db, 'alex@example.com', {
      inviteOnly: true,
      platformAdminEmails: new Set(),
    });
    expect(ok).toBe(true);
  });

  it('rejects disabled product users even when invite-only is off', async () => {
    const db = {
      select: vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue([
              { id: 'u1', disabledAt: new Date('2026-01-01T00:00:00Z') },
            ]),
          }),
        }),
      }),
    } as never;

    const ok = await canEmailSignIn(db, 'blocked@example.com', {
      inviteOnly: false,
      platformAdminEmails: new Set(),
    });
    expect(ok).toBe(false);
  });

  it('rejects unknown emails when invite-only', async () => {
    const db = {
      select: vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue([]),
          }),
        }),
      }),
    } as never;

    const ok = await canEmailSignIn(db, 'stranger@example.com', {
      inviteOnly: true,
      platformAdminEmails: new Set(),
    });
    expect(ok).toBe(false);
  });

  it('allows any valid email when invite-only is off', async () => {
    const db = mockDb([]) as never;
    const ok = await canEmailSignIn(db, 'anyone@example.com', {
      inviteOnly: false,
      platformAdminEmails: new Set(),
    });
    expect(ok).toBe(true);
  });

  it('rejects malformed email', async () => {
    const db = mockDb([]) as never;
    const ok = await canEmailSignIn(db, 'not-an-email', {
      inviteOnly: false,
      platformAdminEmails: new Set(),
    });
    expect(ok).toBe(false);
  });
});
