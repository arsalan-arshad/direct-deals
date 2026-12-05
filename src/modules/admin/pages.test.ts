import { describe, expect, it } from 'vitest';

import { adminPageActionSchema } from './pages';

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
