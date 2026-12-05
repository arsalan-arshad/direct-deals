import { describe, expect, it, vi } from 'vitest';

import { hashWithPepper } from '@/src/modules/briefs/hash';

import { applyEmailSuppression } from './apply-suppression';

describe('applyEmailSuppression', () => {
  it('inserts peppered hash and reports inserted', async () => {
    const pepper = 'test-pepper';
    const email = 'bounce@harbourswim.example';
    const expectedHash = hashWithPepper(email, pepper);
    const returning = vi.fn().mockResolvedValue([{ emailHash: expectedHash }]);
    const onConflictDoNothing = vi.fn(() => ({ returning }));
    const values = vi.fn(() => ({ onConflictDoNothing }));
    const insert = vi.fn(() => ({ values }));
    const db = { insert } as never;

    const result = await applyEmailSuppression(db, pepper, {
      email,
      reason: 'bounce',
      providerEmailId: 'msg_1',
      eventType: 'email.bounced',
    });

    expect(result).toEqual({
      emailHash: expectedHash,
      reason: 'bounce',
      inserted: true,
    });
    expect(insert).toHaveBeenCalled();
    expect(values).toHaveBeenCalledWith({
      emailHash: expectedHash,
      reason: 'bounce',
    });
  });

  it('reports inserted false on conflict', async () => {
    const returning = vi.fn().mockResolvedValue([]);
    const onConflictDoNothing = vi.fn(() => ({ returning }));
    const values = vi.fn(() => ({ onConflictDoNothing }));
    const insert = vi.fn(() => ({ values }));
    const db = { insert } as never;

    const result = await applyEmailSuppression(db, 'p', {
      email: 'x@example.com',
      reason: 'complaint',
      providerEmailId: null,
      eventType: 'email.complained',
    });
    expect(result.inserted).toBe(false);
    expect(result.reason).toBe('complaint');
  });
});
