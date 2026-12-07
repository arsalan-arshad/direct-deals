import { describe, expect, it } from 'vitest';

import {
  loginEmailBucketKey,
  loginIpBucketKey,
  readReturningCount,
  readReturningRateLimit,
} from './rate-limit';

describe('readReturningCount', () => {
  it('reads count from a row array (postgres-js RowList shape)', () => {
    expect(readReturningCount([{ count: 3 }])).toBe(3);
  });

  it('reads count from { rows } wrappers', () => {
    expect(readReturningCount({ rows: [{ count: '2' }] })).toBe(2);
  });

  it('returns 0 for empty / unknown shapes', () => {
    expect(readReturningCount([])).toBe(0);
    expect(readReturningCount({})).toBe(0);
    expect(readReturningCount(null)).toBe(0);
  });
});

describe('readReturningRateLimit', () => {
  it('reads count and window_start together', () => {
    const windowStart = new Date('2026-12-07T10:00:00.000Z');
    expect(
      readReturningRateLimit([{ count: 2, window_start: windowStart }]),
    ).toEqual({ count: 2, windowStartMs: windowStart.getTime() });
  });

  it('parses ISO window_start strings', () => {
    const { windowStartMs } = readReturningRateLimit({
      rows: [{ count: '1', window_start: '2026-12-07T10:00:00.000Z' }],
    });
    expect(windowStartMs).toBe(Date.parse('2026-12-07T10:00:00.000Z'));
  });
});

describe('login bucket keys', () => {
  it('scopes IP and email magic-link buckets', () => {
    expect(loginIpBucketKey('abc')).toBe('login_magic:ip:abc');
    expect(loginEmailBucketKey('def')).toBe('login_magic:email:def');
  });
});

/**
 * Optional live-DB check. CI runs `pnpm test` before migrate, so this must
 * not run merely because DATABASE_URL is set. Opt in with RUN_DB_INTEGRATION=1
 * after `pnpm db:migrate`.
 */
describe('consumeRateLimit (opt-in DB integration)', () => {
  it('accepts ISO-bound timestamps without throwing', async () => {
    if (process.env.RUN_DB_INTEGRATION !== '1' || !process.env.DATABASE_URL) {
      return;
    }
    const { createDb } = await import('@/src/db/client');
    const { consumeRateLimit, briefIpBucketKey } = await import('./rate-limit');
    const { db, client } = createDb(process.env.DATABASE_URL);
    try {
      const key = briefIpBucketKey(`test-${Date.now()}`);
      const first = await consumeRateLimit(db, {
        bucketKey: key,
        limit: 5,
        windowMs: 60 * 60 * 1000,
      });
      expect(first).toEqual({ ok: true, count: 1 });
      const second = await consumeRateLimit(db, {
        bucketKey: key,
        limit: 5,
        windowMs: 60 * 60 * 1000,
      });
      expect(second).toEqual({ ok: true, count: 2 });
    } finally {
      await client.end({ timeout: 5 });
    }
  });
});
