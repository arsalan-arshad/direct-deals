import Link from 'next/link';

/**
 * S11 banner when a visible stat is older than STATS_STALE_AFTER_DAYS.
 */
export function StaleStatsBanner({
  creatorId,
  staleAfterDays,
}: {
  creatorId: string;
  staleAfterDays: number;
}) {
  return (
    <div
      role="status"
      className="mb-6 rounded-[var(--dd-radius-md)] border border-amber-700/30 bg-amber-50 px-4 py-3 text-sm text-[var(--dd-color-ink)]"
    >
      <p>
        Some stats are more than {staleAfterDays} days old. Update your stats so
        brands see current numbers.{' '}
        <Link
          href={`/dashboard/creators/${creatorId}/edit?tab=stats`}
          className="font-medium text-[var(--dd-color-accent)] underline-offset-2 hover:underline"
        >
          Update now
        </Link>
      </p>
    </div>
  );
}
