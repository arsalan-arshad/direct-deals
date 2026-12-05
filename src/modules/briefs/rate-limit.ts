/**
 * Fixed-window rate limits via `rate_limit_buckets` (DATA_MODEL §3.15).
 * Domain module: no Next.js imports.
 */
import { eq, sql } from 'drizzle-orm';

import { rateLimitBuckets } from '@/src/db/schema';
import type { CreatorsDb } from '@/src/modules/creators/load-page-source';

export type RateLimitResult = { ok: true } | { ok: false; code: 'rate_limited' };

/**
 * Increment a fixed window counter. Returns rate_limited when count would exceed `limit`.
 * Window resets when `now - windowStart >= windowMs`.
 */
export async function consumeRateLimit(
  db: CreatorsDb,
  input: {
    bucketKey: string;
    limit: number;
    windowMs: number;
    now?: Date;
  },
): Promise<RateLimitResult> {
  const now = input.now ?? new Date();
  const { bucketKey, limit, windowMs } = input;

  const existing = await db
    .select({
      bucketKey: rateLimitBuckets.bucketKey,
      windowStart: rateLimitBuckets.windowStart,
      count: rateLimitBuckets.count,
    })
    .from(rateLimitBuckets)
    .where(eq(rateLimitBuckets.bucketKey, bucketKey))
    .limit(1);

  let row = existing[0];

  if (!row) {
    await db
      .insert(rateLimitBuckets)
      .values({
        bucketKey,
        windowStart: now,
        count: 1,
        updatedAt: now,
      })
      .onConflictDoNothing();

    const again = await db
      .select({
        bucketKey: rateLimitBuckets.bucketKey,
        windowStart: rateLimitBuckets.windowStart,
        count: rateLimitBuckets.count,
      })
      .from(rateLimitBuckets)
      .where(eq(rateLimitBuckets.bucketKey, bucketKey))
      .limit(1);

    row = again[0];
    if (!row) return { ok: false, code: 'rate_limited' };
    // Our insert won (count stayed 1 in a fresh window).
    const start =
      row.windowStart instanceof Date ? row.windowStart : new Date(row.windowStart);
    if (row.count === 1 && now.getTime() - start.getTime() < windowMs) {
      return { ok: true };
    }
  }

  const windowStart =
    row.windowStart instanceof Date ? row.windowStart : new Date(row.windowStart);
  const elapsed = now.getTime() - windowStart.getTime();

  if (elapsed >= windowMs) {
    await db
      .update(rateLimitBuckets)
      .set({
        windowStart: now,
        count: 1,
        updatedAt: now,
      })
      .where(eq(rateLimitBuckets.bucketKey, bucketKey));
    return { ok: true };
  }

  if (row.count >= limit) {
    return { ok: false, code: 'rate_limited' };
  }

  await db
    .update(rateLimitBuckets)
    .set({
      count: sql`${rateLimitBuckets.count} + 1`,
      updatedAt: now,
    })
    .where(eq(rateLimitBuckets.bucketKey, bucketKey));

  return { ok: true };
}

export function briefIpBucketKey(ipHash: string): string {
  return `brief_submit:ip:${ipHash}`;
}

export function briefEmailCreatorBucketKey(emailHash: string, creatorId: string): string {
  return `brief_submit:email_creator:${emailHash}:${creatorId}`;
}
