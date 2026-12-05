import { describe, expect, it, vi } from 'vitest';

/**
 * Ledger claim semantics without a live DB: duplicate = second claim skipped.
 * Mirrors INSERT … ON CONFLICT DO NOTHING RETURNING.
 */
describe('outbound email idempotency contract', () => {
  it('skips send when claim returns empty (already claimed)', async () => {
    const claimedOnce = { current: false };
    const send = vi.fn(async () => ({ ok: true as const, providerMessageId: 'm1' }));

    async function claim(): Promise<{ claimed: boolean }> {
      if (claimedOnce.current) return { claimed: false };
      claimedOnce.current = true;
      return { claimed: true };
    }

    async function maybeSend(): Promise<'sent' | 'skipped'> {
      const c = await claim();
      if (!c.claimed) return 'skipped';
      await send();
      return 'sent';
    }

    expect(await maybeSend()).toBe('sent');
    expect(await maybeSend()).toBe('skipped');
    expect(send).toHaveBeenCalledTimes(1);
  });
});
