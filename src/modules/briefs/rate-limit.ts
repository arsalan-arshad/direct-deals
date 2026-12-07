/**
 * Fixed-window rate limits via `rate_limit_buckets` (DATA_MODEL §3.15).
 * Atomic: INSERT … ON CONFLICT DO UPDATE … RETURNING count.
 * Domain module: no Next.js imports.
 */
import { sql } from 'drizzle-orm';

import type { CreatorsDb } from '@/src/modules/creators/load-page-source';

export type RateLimitResult =
  | { ok: true; count: number }
  | { ok: false; code: 'rate_limited'; count: number; retryAfterMs: number };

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
    RETURNING count, window_start
  `);

  const { count, windowStartMs } = readReturningRateLimit(result);
  const retryAfterMs = Math.max(
    0,
    (Number.isFinite(windowStartMs) ? windowStartMs : now.getTime()) + windowMsInt - now.getTime(),
  );

  if (!Number.isFinite(count) || count < 1 || count > limit) {
    return {
      ok: false,
      code: 'rate_limited',
      count: Number.isFinite(count) ? count : 0,
      retryAfterMs,
    };
  }
  return { ok: true, count };
}

/** postgres-js / drizzle execute may return a row array or `{ rows }`. */
export function readReturningCount(result: unknown): number {
  return readReturningRateLimit(result).count;
}

export function readReturningRateLimit(result: unknown): {
  count: number;
  windowStartMs: number;
} {
  const row = firstReturningRow(result);
  const count = Number(row?.count ?? 0);
  const windowStartMs = parseWindowStartMs(row?.window_start);
  return { count, windowStartMs };
}

function firstReturningRow(
  result: unknown,
): { count?: unknown; window_start?: unknown } | undefined {
  if (Array.isArray(result)) {
    return result[0] as { count?: unknown; window_start?: unknown } | undefined;
  }
  if (result && typeof result === 'object' && 'rows' in result) {
    const rows = (result as { rows: unknown }).rows;
    if (Array.isArray(rows)) {
      return rows[0] as { count?: unknown; window_start?: unknown } | undefined;
    }
  }
  return undefined;
}

function parseWindowStartMs(value: unknown): number {
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'string' || typeof value === 'number') {
    const ms = new Date(value).getTime();
    return Number.isFinite(ms) ? ms : NaN;
  }
  return NaN;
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

/** Per-email magic-link cooldown (matches 5-minute UI). */
export function loginEmailBucketKey(emailHash: string): string {
  return `login_magic:email:${emailHash}`;
}

export function outboundEmailRecipientDailyBucketKey(recipientHash: string): string {
  return `outbound_email:recipient_day:${recipientHash}`;
}
