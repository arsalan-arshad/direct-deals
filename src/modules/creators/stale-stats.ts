/**
 * Stale-stats detection for editor banner + E9 reminder (DATA_MODEL.md §4).
 * Domain module: no Next.js imports.
 */

export type StatForStaleCheck = {
  platform: string;
  isVisible: boolean;
  followerCount: number | null;
  /** ISO string or Date. Null means never updated → treat as stale when visible. */
  statUpdatedAt: Date | string | null;
};

export type StaleStat = {
  platform: string;
  /** Null when never updated. */
  statUpdatedAt: Date | null;
};

function toDate(raw: Date | string | null | undefined): Date | null {
  if (!raw) return null;
  const d = raw instanceof Date ? raw : new Date(raw);
  if (Number.isNaN(d.getTime())) return null;
  return d;
}

/**
 * A visible platform with a confirmed number is stale when
 * `stat_updated_at` is missing or older than `staleAfterDays`.
 * Invisible / "Not visible" rows do not drive the banner (DATA_MODEL: visible platforms).
 */
export function findStaleStats(
  stats: StatForStaleCheck[],
  staleAfterDays: number,
  now: Date = new Date(),
): StaleStat[] {
  const cutoffMs = now.getTime() - staleAfterDays * 24 * 60 * 60 * 1000;
  const stale: StaleStat[] = [];

  for (const row of stats) {
    if (!row.isVisible) continue;
    if (row.followerCount === null || row.followerCount === undefined) continue;

    const updated = toDate(row.statUpdatedAt);
    if (!updated || updated.getTime() < cutoffMs) {
      stale.push({ platform: row.platform, statUpdatedAt: updated });
    }
  }

  return stale;
}

export function hasStaleStats(
  stats: StatForStaleCheck[],
  staleAfterDays: number,
  now: Date = new Date(),
): boolean {
  return findStaleStats(stats, staleAfterDays, now).length > 0;
}

/** Oldest `stat_updated_at` among stale visible stats (for E9 copy). */
export function oldestStaleStatDate(stale: StaleStat[]): Date | null {
  let oldest: Date | null = null;
  for (const s of stale) {
    if (!s.statUpdatedAt) continue;
    if (!oldest || s.statUpdatedAt.getTime() < oldest.getTime()) {
      oldest = s.statUpdatedAt;
    }
  }
  return oldest;
}
