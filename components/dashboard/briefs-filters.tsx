'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useTransition } from 'react';

type CreatorOption = { id: string; displayName: string; handle: string };

export function BriefsFilters({
  showCreatorFilter,
  creators,
}: {
  showCreatorFilter: boolean;
  creators: CreatorOption[];
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();

  function update(key: string, value: string) {
    const next = new URLSearchParams(searchParams.toString());
    const isDefault =
      (key === 'status' && value === 'new') ||
      (key === 'sort' && value === 'newest') ||
      (key === 'creatorId' && value === '');

    if (isDefault) {
      next.delete(key);
    } else {
      next.set(key, value);
    }

    startTransition(() => {
      const qs = next.toString();
      router.push(qs ? `/dashboard?${qs}` : '/dashboard');
    });
  }

  const status = searchParams.get('status') ?? 'new';
  const creatorId = searchParams.get('creatorId') ?? '';
  const sort = searchParams.get('sort') ?? 'newest';

  return (
    <div
      className={`mt-6 flex flex-wrap gap-3 ${pending ? 'opacity-70' : ''}`}
    >
      {showCreatorFilter ? (
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-[var(--dd-color-muted)]">Creator</span>
          <select
            className="h-10 rounded-[var(--dd-radius-md)] border border-[var(--dd-color-border)] bg-[var(--dd-color-surface)] px-3"
            value={creatorId}
            onChange={(e) => update('creatorId', e.target.value)}
          >
            <option value="">All</option>
            {creators.map((c) => (
              <option key={c.id} value={c.id}>
                {c.displayName} (@{c.handle})
              </option>
            ))}
          </select>
        </label>
      ) : null}

      <label className="flex flex-col gap-1 text-sm">
        <span className="text-[var(--dd-color-muted)]">Status</span>
        <select
          className="h-10 rounded-[var(--dd-radius-md)] border border-[var(--dd-color-border)] bg-[var(--dd-color-surface)] px-3"
          value={status}
          onChange={(e) => update('status', e.target.value)}
        >
          <option value="new">New</option>
          <option value="accepted">Accepted</option>
          <option value="declined">Declined</option>
          <option value="all">All</option>
        </select>
      </label>

      <label className="flex flex-col gap-1 text-sm">
        <span className="text-[var(--dd-color-muted)]">Sort</span>
        <select
          className="h-10 rounded-[var(--dd-radius-md)] border border-[var(--dd-color-border)] bg-[var(--dd-color-surface)] px-3"
          value={sort}
          onChange={(e) => update('sort', e.target.value)}
        >
          <option value="newest">Newest</option>
          <option value="oldest">Oldest</option>
          <option value="score_desc">Score high → low</option>
          <option value="score_asc">Score low → high</option>
        </select>
      </label>
    </div>
  );
}
