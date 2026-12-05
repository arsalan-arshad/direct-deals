import type { Metadata } from 'next';
import Link from 'next/link';
import { connection } from 'next/server';

import { AgencyOverviewPanel } from '@/components/dashboard/agency-overview';
import { Button } from '@/components/ui/button';
import { getDb } from '@/src/db/client';
import {
  getAgencyOverview,
  resolveAgencyIdForViewer,
} from '@/src/modules/agencies';
import { signOut } from '@/src/server/auth';
import { requireDashboardSession } from '@/src/server/require-session';

/** Session-backed page — allow blocking under cacheComponents. */
export const instant = false;

export const metadata: Metadata = {
  title: 'Agency',
  robots: { index: false, follow: false },
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function AgencyDashboardPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await connection();
  const session = await requireDashboardSession();
  const roles = session.roles;

  const raw = await searchParams;
  const preferred =
    typeof raw.id === 'string'
      ? raw.id
      : typeof raw.agencyId === 'string'
        ? raw.agencyId
        : null;

  if (!roles || !process.env.DATABASE_URL) {
    return (
      <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-10">
        <h1 className="text-3xl font-bold tracking-tight text-[var(--dd-color-ink)]">
          Agency
        </h1>
        <p className="mt-4 text-sm text-[var(--dd-color-ink-soft)]">
          Your account is not linked to an agency yet.
        </p>
        <p className="mt-6">
          <Link
            href="/dashboard"
            className="text-sm text-[var(--dd-color-accent)] underline"
          >
            Back to briefs
          </Link>
        </p>
      </main>
    );
  }

  const agencyId = resolveAgencyIdForViewer(roles, preferred);

  if (!agencyId) {
    return (
      <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-10">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm font-medium tracking-wide text-[var(--dd-color-accent)] uppercase">
              Direct Deals
            </p>
            <h1 className="mt-1 text-3xl font-bold tracking-tight text-[var(--dd-color-ink)]">
              Agency
            </h1>
          </div>
          <Link
            href="/dashboard"
            className="text-sm text-[var(--dd-color-accent)] underline"
          >
            Briefs inbox
          </Link>
        </header>
        <p className="mt-8 text-sm text-[var(--dd-color-ink-soft)]">
          You are not a member of an agency. Ask an agency admin to invite you,
          or ask the platform admin to add you for a pilot.
        </p>
      </main>
    );
  }

  let overview = null;
  try {
    const result = await getAgencyOverview({
      db: getDb(),
      roles,
      agencyId,
    });
    if (result.ok) overview = result.data;
  } catch {
    overview = null;
  }

  if (!overview) {
    return (
      <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-10">
        <h1 className="text-3xl font-bold tracking-tight text-[var(--dd-color-ink)]">
          Agency
        </h1>
        <p className="mt-4 text-sm text-[var(--dd-color-ink-soft)]">
          Could not load this agency.
        </p>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-10">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium tracking-wide text-[var(--dd-color-accent)] uppercase">
            Direct Deals
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-[var(--dd-color-ink)]">
            {overview.name}
          </h1>
          <p className="mt-2 text-sm text-[var(--dd-color-ink-soft)]">
            Agency overview · signed in as {session.email}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/dashboard"
            className="text-sm text-[var(--dd-color-accent)] underline"
          >
            Shared inbox
          </Link>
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

      <div className="mt-10">
        <AgencyOverviewPanel initial={overview} />
      </div>
    </main>
  );
}
