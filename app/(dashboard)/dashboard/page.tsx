import type { Metadata } from 'next';
import { connection } from 'next/server';

import { Button } from '@/components/ui/button';
import { signOut } from '@/src/server/auth';
import { requireDashboardSession } from '@/src/server/require-session';

/** Session-backed page — allow blocking under cacheComponents. */
export const instant = false;

export const metadata: Metadata = {
  title: 'Dashboard',
  robots: { index: false, follow: false },
};

export default async function DashboardPage() {
  await connection();
  const session = await requireDashboardSession();
  const roles = session.roles;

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
      </header>

      <section className="mt-10 rounded-[var(--dd-radius-md)] border border-[var(--dd-color-border)] bg-[var(--dd-color-surface)] px-5 py-6">
        <h2 className="text-lg font-semibold text-[var(--dd-color-ink)]">Inbox coming next</h2>
        <p className="mt-2 text-sm leading-relaxed text-[var(--dd-color-ink-soft)]">
          Auth is live. The briefs list, Accept / Decline, and contact sharing land in Phase 7.
        </p>
        <ul className="mt-4 space-y-1 text-sm text-[var(--dd-color-muted)]">
          <li>Platform admin: {session.isPlatformAdmin ? 'yes' : 'no'}</li>
          <li>Owned creators: {roles?.ownedCreatorIds.length ?? 0}</li>
          <li>Agency memberships: {roles?.agencyMemberships.length ?? 0}</li>
        </ul>
      </section>
    </main>
  );
}
