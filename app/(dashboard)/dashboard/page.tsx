import type { Metadata } from 'next';
import Link from 'next/link';
import { connection } from 'next/server';
import { Suspense } from 'react';

import { BriefsFilters } from '@/components/dashboard/briefs-filters';
import {
  PendingAgencyInvites,
  type PendingAgencyInvite,
} from '@/components/dashboard/pending-agency-invites';
import { ScoreChip } from '@/components/dashboard/score-chip';
import { Button } from '@/components/ui/button';
import { getDb } from '@/src/db/client';
import { listPendingCreatorInvites } from '@/src/modules/agencies';
import {
  briefsListQuerySchema,
  listDashboardBriefs,
  listFilterCreators,
  type DashboardBriefListItem,
} from '@/src/modules/briefs';
import {
  listEditableCreators,
  type EditableCreator,
} from '@/src/modules/creators';
import { signOut } from '@/src/server/auth';
import { requireDashboardSession } from '@/src/server/require-session';

/** Session-backed page — allow blocking under cacheComponents. */
export const instant = false;

export const metadata: Metadata = {
  title: 'Briefs',
  robots: { index: false, follow: false },
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function statusLabel(status: string): string {
  switch (status) {
    case 'new':
      return 'New';
    case 'accepted':
      return 'Accepted';
    case 'declined':
      return 'Declined';
    default:
      return status;
  }
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await connection();
  const session = await requireDashboardSession();
  const roles = session.roles;

  const raw = await searchParams;
  const parsed = briefsListQuerySchema.safeParse({
    status: typeof raw.status === 'string' ? raw.status : undefined,
    creatorId: typeof raw.creatorId === 'string' ? raw.creatorId : undefined,
    sort: typeof raw.sort === 'string' ? raw.sort : undefined,
  });
  const query = parsed.success
    ? parsed.data
    : briefsListQuerySchema.parse({});

  let items: DashboardBriefListItem[] = [];
  let showCreatorFilter = false;
  let creators: Array<{ id: string; displayName: string; handle: string }> =
    [];
  let editableCreators: EditableCreator[] = [];
  let pendingInvites: PendingAgencyInvite[] = [];
  const isAgencyMember = Boolean(roles && roles.agencyMemberships.length > 0);

  if (roles && process.env.DATABASE_URL) {
    try {
      const db = getDb();
      const [list, filterCreators, editable, invites] = await Promise.all([
        listDashboardBriefs({ db, roles, query }),
        listFilterCreators({ db, roles }),
        listEditableCreators({ db, roles }),
        listPendingCreatorInvites({ db, roles }),
      ]);
      if (list.ok) {
        items = list.items;
        showCreatorFilter = list.showCreatorFilter;
      }
      creators = filterCreators;
      editableCreators = editable;
      pendingInvites = invites;
    } catch {
      items = [];
    }
  }

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-10">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium tracking-wide text-[var(--dd-color-accent)] uppercase">
            Direct Deals
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-[var(--dd-color-ink)]">
            Briefs
          </h1>
          <p className="mt-2 text-sm text-[var(--dd-color-ink-soft)]">
            Signed in as {session.email}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {isAgencyMember ? (
            <Link
              href="/dashboard/agency"
              className="text-sm text-[var(--dd-color-accent)] underline"
            >
              Agency overview
            </Link>
          ) : null}
          <form
            action={async () => {
              'use server';
              await signOut({ redirectTo: '/login' });
            }}
          >
            <Button type="submit" variant="outline" size="sm">
              Sign out
            </Button>
          </form>
        </div>
      </header>

      {!roles ? (
        <section className="mt-10 rounded-[var(--dd-radius-md)] border border-[var(--dd-color-border)] bg-[var(--dd-color-surface)] px-5 py-6">
          <p className="text-sm text-[var(--dd-color-ink-soft)]">
            Your account is signed in but not linked to a creator or agency yet.{' '}
            <Link href="/onboarding" className="text-[var(--dd-color-accent)] underline">
              Finish setup
            </Link>
            .
          </p>
        </section>
      ) : (
        <>
          <PendingAgencyInvites invites={pendingInvites} />

          {editableCreators.length > 0 ? (
            <section className="mt-8">
              <h2 className="text-sm font-semibold tracking-wide text-[var(--dd-color-ink)] uppercase">
                Your pages
              </h2>
              <ul className="mt-3 flex flex-wrap gap-2">
                {editableCreators.map((c) => (
                  <li key={c.id} className="flex flex-col gap-1">
                    <Link
                      href={`/dashboard/creators/${c.id}/edit`}
                      className="inline-flex rounded-[var(--dd-radius-md)] border border-[var(--dd-color-border)] bg-[var(--dd-color-surface)] px-3 py-2 text-sm text-[var(--dd-color-ink)] hover:border-[var(--dd-color-accent)]"
                    >
                      Edit @{c.handle}
                    </Link>
                    {c.visibility === 'pending_review' ? (
                      <span className="text-xs text-[var(--dd-color-ink-soft)]">
                        Your page is under review
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <Suspense fallback={null}>
            <BriefsFilters
              showCreatorFilter={showCreatorFilter}
              creators={creators}
            />
          </Suspense>

          <ul className="mt-6 space-y-3">
            {items.length === 0 ? (
              <li className="rounded-[var(--dd-radius-md)] border border-dashed border-[var(--dd-color-border)] px-5 py-8 text-center text-sm text-[var(--dd-color-ink-soft)]">
                No briefs match these filters.
              </li>
            ) : (
              items.map((item) => (
                <li key={item.id}>
                  <Link
                    href={`/dashboard/briefs/${item.id}`}
                    className="block rounded-[var(--dd-radius-md)] border border-[var(--dd-color-border)] bg-[var(--dd-color-surface)] px-5 py-4 transition-colors hover:border-[var(--dd-color-accent)]"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="font-semibold text-[var(--dd-color-ink)]">
                        {item.brandName}
                      </p>
                      <p className="text-sm text-[var(--dd-color-muted)]">
                        {item.packageTitle ?? 'Not sure'} ·{' '}
                        {item.budgetRangeLabel}
                      </p>
                    </div>
                    <div className="mt-2">
                      <ScoreChip
                        score={item.latestScore}
                        band={item.scoreBand}
                        summary={item.latestSummary}
                      />
                    </div>
                    <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-sm text-[var(--dd-color-ink-soft)]">
                      <span>Status: {statusLabel(item.status)}</span>
                      {item.screeningBadge ? (
                        <span>· {item.screeningBadge.label}</span>
                      ) : null}
                      {showCreatorFilter ? (
                        <span>
                          · {item.creatorDisplayName} (@{item.creatorHandle})
                        </span>
                      ) : null}
                    </div>
                  </Link>
                </li>
              ))
            )}
          </ul>
        </>
      )}
    </main>
  );
}
