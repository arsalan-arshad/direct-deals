import type { Metadata } from 'next';
import Link from 'next/link';
import { connection } from 'next/server';

import { getDb } from '@/src/db/client';
import { listAdminBriefs } from '@/src/modules/admin';
import { requireAdminPageSession } from '@/src/server/require-admin';

export const instant = false;

export const metadata: Metadata = {
  title: 'Admin · Briefs',
  robots: { index: false, follow: false },
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function AdminBriefsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await connection();
  const admin = await requireAdminPageSession();
  if (!admin) return null;
  const sp = await searchParams;
  const status = typeof sp.status === 'string' ? sp.status : undefined;
  const screeningState =
    typeof sp.screeningState === 'string' ? sp.screeningState : undefined;

  let items: Awaited<ReturnType<typeof listAdminBriefs>> = [];
  if (process.env.DATABASE_URL) {
    try {
      items = await listAdminBriefs(getDb(), { status, screeningState });
    } catch {
      items = [];
    }
  }

  return (
    <main>
      <h1 className="text-2xl font-bold">Briefs</h1>
      <form method="get" className="mt-4 flex flex-wrap gap-2">
        <select
          name="status"
          defaultValue={status ?? ''}
          className="rounded border px-2 py-1 text-sm"
        >
          <option value="">All statuses</option>
          <option value="new">new</option>
          <option value="accepted">accepted</option>
          <option value="declined">declined</option>
        </select>
        <select
          name="screeningState"
          defaultValue={screeningState ?? ''}
          className="rounded border px-2 py-1 text-sm"
        >
          <option value="">All screening</option>
          <option value="needs_review">needs_review</option>
          <option value="screened">screened</option>
          <option value="pending">pending</option>
        </select>
        <button type="submit" className="rounded bg-[var(--dd-color-ink)] px-3 py-1 text-sm text-white">
          Filter
        </button>
      </form>
      <ul className="mt-6 space-y-2">
        {items.map((b) => (
          <li key={b.id}>
            <Link
              href={`/admin/briefs/${b.id}`}
              className="block rounded border border-[var(--dd-color-border)] px-4 py-3 text-sm hover:border-[var(--dd-color-accent)]"
            >
              <span className="font-medium">{b.brandName}</span> → @{b.creatorHandle}
              <span className="ml-2 text-[var(--dd-color-muted)]">
                {b.status} · {b.screeningState}
                {b.latestScore != null ? ` · score ${b.latestScore}` : ''}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
