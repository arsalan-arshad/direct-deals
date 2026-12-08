import { describe, expect, it } from 'vitest';

import {
  adminPageActionSchema,
  nextBriefsEnabledAfterAction,
} from './pages';

describe('adminPageActionSchema', () => {
  it('requires reason for reject', () => {
    expect(adminPageActionSchema.safeParse({ action: 'reject' }).success).toBe(false);
    expect(
      adminPageActionSchema.safeParse({ action: 'reject', reason: 'Incomplete bio' })
        .success,
    ).toBe(true);
  });

  it('accepts approve and set_visibility', () => {
    expect(adminPageActionSchema.safeParse({ action: 'approve' }).success).toBe(true);
    expect(
      adminPageActionSchema.safeParse({
        action: 'set_visibility',
        visibility: 'unlisted',
      }).success,
    ).toBe(true);
  });
});

describe('nextBriefsEnabledAfterAction', () => {
  it('suspend → approve restores briefsEnabled', () => {
    const suspended = nextBriefsEnabledAfterAction({ action: 'suspend' }, true);
    expect(suspended).toBe(false);
    const approved = nextBriefsEnabledAfterAction(
      { action: 'approve', markOwnershipVerified: true },
      suspended,
    );
    expect(approved).toBe(true);
  });

  it('approve restores even when already false', () => {
    expect(
      nextBriefsEnabledAfterAction(
        { action: 'approve', markOwnershipVerified: true },
        false,
      ),
    ).toBe(true);
  });

  it('demo_private forces briefs off', () => {
    expect(
      nextBriefsEnabledAfterAction(
        { action: 'set_visibility', visibility: 'demo_private' },
        true,
      ),
    ).toBe(false);
  });
});
