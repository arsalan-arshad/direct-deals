/**
 * Fixed-window rate limits via `rate_limit_buckets` (DATA_MODEL §3.15).
 * Atomic: INSERT … ON CONFLICT DO UPDATE … RETURNING count.
 * Domain module: no Next.js imports.
 */
import { sql } from 'drizzle-orm';

import type { CreatorsDb } from '@/src/modules/creators/load-page-source';

export type RateLimitResult =
  | { ok: true; count: number }
  | { ok: false; code: 'rate_limited'; count: number };

type CountRow = { count: number };

/**
 * Increment a fixed window counter atomically.
 * Returns rate_limited when the returned count exceeds `limit`.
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
  const windowMsInt = Math.max(1, Math.floor(windowMs));

  const result = await db.execute(sql`
    INSERT INTO rate_limit_buckets (bucket_key, window_start, count, updated_at)
    VALUES (${bucketKey}, ${now}, 1, ${now})
    ON CONFLICT (bucket_key) DO UPDATE SET
      count = CASE
        WHEN (EXTRACT(EPOCH FROM (${now}::timestamptz - rate_limit_buckets.window_start)) * 1000)
          >= ${windowMsInt}
          THEN 1
        ELSE rate_limit_buckets.count + 1
      END,
      window_start = CASE
        WHEN (EXTRACT(EPOCH FROM (${now}::timestamptz - rate_limit_buckets.window_start)) * 1000)
          >= ${windowMsInt}
          THEN ${now}::timestamptz
        ELSE rate_limit_buckets.window_start
      END,
      updated_at = ${now}::timestamptz
    RETURNING count
  `);

  const rows = result as unknown as CountRow[];
  const count = Number(rows[0]?.count ?? 0);

  if (!Number.isFinite(count) || count < 1 || count > limit) {
    return { ok: false, code: 'rate_limited', count: Number.isFinite(count) ? count : 0 };
  }
  return { ok: true, count };
}

export function briefIpBucketKey(ipHash: string): string {
  return `brief_submit:ip:${ipHash}`;
}

export function briefEmailCreatorBucketKey(emailHash: string, creatorId: string): string {
  return `brief_submit:email_creator:${emailHash}:${creatorId}`;
}

export function briefCreatorDailyBucketKey(creatorId: string): string {
  return `brief_submit:creator_day:${creatorId}`;
}

export function loginIpBucketKey(ipHash: string): string {
  return `login_magic:ip:${ipHash}`;
}

export function outboundEmailRecipientDailyBucketKey(recipientHash: string): string {
  return `outbound_email:recipient_day:${recipientHash}`;
}
