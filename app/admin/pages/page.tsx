import type { Metadata } from 'next';
import { connection } from 'next/server';

import { PageModerationActions } from '@/components/admin/page-moderation-actions';
import { getDb } from '@/src/db/client';
import { listAdminPages } from '@/src/modules/admin';
import { requireAdminPageSession } from '@/src/server/require-admin';

export const instant = false;

export const metadata: Metadata = {
  title: 'Admin · Pages',
  robots: { index: false, follow: false },
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function AdminPagesPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await connection();
  const admin = await requireAdminPageSession();
  if (!admin) return null;
  const sp = await searchParams;
  const q = typeof sp.q === 'string' ? sp.q : undefined;
  const visibility = typeof sp.visibility === 'string' ? sp.visibility : undefined;

  let pages: Awaited<ReturnType<typeof listAdminPages>> = [];
  if (process.env.DATABASE_URL) {
    try {
      pages = await listAdminPages(getDb(), { q, visibility });
    } catch {
      pages = [];
    }
  }

  return (
    <main>
      <h1 className="text-2xl font-bold text-[var(--dd-color-ink)]">Pages</h1>
      <form className="mt-4 flex flex-wrap gap-2" method="get">
        <input
          name="q"
          defaultValue={q ?? ''}
          placeholder="Search handle or name"
          className="rounded border border-[var(--dd-color-border)] px-3 py-2 text-sm"
        />
        <select
          name="visibility"
          defaultValue={visibility ?? ''}
          className="rounded border border-[var(--dd-color-border)] px-3 py-2 text-sm"
        >
          <option value="">All visibilities</option>
          <option value="pending_review">pending_review</option>
          <option value="live">live</option>
          <option value="unlisted">unlisted</option>
          <option value="draft">draft</option>
          <option value="demo_private">demo_private</option>
        </select>
        <button
          type="submit"
          className="rounded bg-[var(--dd-color-ink)] px-3 py-2 text-sm text-[var(--dd-color-paper)]"
        >
          Filter
        </button>
      </form>

      <ul className="mt-6 space-y-4">
        {pages.length === 0 ? (
          <li className="text-sm text-[var(--dd-color-ink-soft)]">No pages match.</li>
        ) : (
          pages.map((p) => (
            <li
              key={p.id}
              className="rounded-[var(--dd-radius-md)] border border-[var(--dd-color-border)] px-4 py-3"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <p className="font-semibold text-[var(--dd-color-ink)]">
                    @{p.handle} · {p.displayName}
                  </p>
                  <p className="text-xs text-[var(--dd-color-muted)]">
                    {p.visibility}
                    {p.briefsEnabled ? '' : ' · briefs off'}
                    {p.ownershipVerificationCode
                      ? ` · code ${p.ownershipVerificationCode}`
                      : ''}
                    {p.ownershipVerifiedAt ? ' · ownership verified' : ''}
                    {p.ownerEmail ? ` · ${p.ownerEmail}` : ''}
                  </p>
                </div>
              </div>
              <PageModerationActions creatorId={p.id} />
            </li>
          ))
        )}
      </ul>
    </main>
  );
}
