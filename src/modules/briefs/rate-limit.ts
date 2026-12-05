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

/**
 * Increment a fixed window counter atomically.
 * Returns rate_limited when the returned count exceeds `limit`.
 *
 * Timestamps are bound as ISO strings — postgres-js `db.execute` rejects Date
 * objects (ERR_INVALID_ARG_TYPE), which previously surfaced as HTTP 503.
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
  const nowIso = now.toISOString();

  const result = await db.execute(sql`
    INSERT INTO rate_limit_buckets (bucket_key, window_start, count, updated_at)
    VALUES (${bucketKey}, ${nowIso}::timestamptz, 1, ${nowIso}::timestamptz)
    ON CONFLICT (bucket_key) DO UPDATE SET
      count = CASE
        WHEN (EXTRACT(EPOCH FROM (${nowIso}::timestamptz - rate_limit_buckets.window_start)) * 1000)
          >= ${windowMsInt}
          THEN 1
        ELSE rate_limit_buckets.count + 1
      END,
      window_start = CASE
        WHEN (EXTRACT(EPOCH FROM (${nowIso}::timestamptz - rate_limit_buckets.window_start)) * 1000)
          >= ${windowMsInt}
          THEN ${nowIso}::timestamptz
        ELSE rate_limit_buckets.window_start
      END,
      updated_at = ${nowIso}::timestamptz
    RETURNING count
  `);

  const count = readReturningCount(result);

  if (!Number.isFinite(count) || count < 1 || count > limit) {
    return { ok: false, code: 'rate_limited', count: Number.isFinite(count) ? count : 0 };
  }
  return { ok: true, count };
}

/** postgres-js / drizzle execute may return a row array or `{ rows }`. */
export function readReturningCount(result: unknown): number {
  if (Array.isArray(result)) {
    const first = result[0] as { count?: unknown } | undefined;
    return Number(first?.count ?? 0);
  }
  if (result && typeof result === 'object' && 'rows' in result) {
    const rows = (result as { rows: unknown }).rows;
    if (Array.isArray(rows)) {
      const first = rows[0] as { count?: unknown } | undefined;
      return Number(first?.count ?? 0);
    }
  }
  return 0;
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
