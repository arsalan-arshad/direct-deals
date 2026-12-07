import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';

import {
  PageEditor,
  type EditorTab,
} from '@/components/dashboard/page-editor';
import { getDb } from '@/src/db/client';
import { getCreatorEditor } from '@/src/modules/creators';
import { getEnv } from '@/src/server/env';
import { requireDashboardSession } from '@/src/server/require-session';

/** Session-backed page — allow blocking under cacheComponents. */
export const instant = false;

export const metadata: Metadata = {
  title: 'Edit page',
  robots: { index: false, follow: false },
};

type Params = { params: Promise<{ creatorId: string }> };
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const TAB_IDS: EditorTab[] = [
  'profile',
  'stats',
  'past-brands',
  'packages',
  'no-go',
  'settings',
];

function parseTab(raw: string | string[] | undefined): EditorTab {
  const value = typeof raw === 'string' ? raw : undefined;
  if (value && (TAB_IDS as string[]).includes(value)) {
    return value as EditorTab;
  }
  return 'profile';
}

export default async function CreatorEditPage({
  params,
  searchParams,
}: {
  params: Params['params'];
  searchParams: SearchParams;
}) {
  await connection();
  const session = await requireDashboardSession();
  const { creatorId } = await params;
  const sp = await searchParams;
  const initialTab = parseTab(sp.tab);

  if (!session.roles || !process.env.DATABASE_URL) {
    notFound();
  }

  let db;
  try {
    db = getDb();
  } catch {
    notFound();
  }

  const env = getEnv();
  const result = await getCreatorEditor({
    db,
    roles: session.roles,
    creatorId,
    staleAfterDays: env.STATS_STALE_AFTER_DAYS,
  });

  if (!result.ok) {
    if (result.code === 'unavailable') {
      return (
        <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-10">
          <h1 className="text-3xl font-bold tracking-tight text-[var(--dd-color-ink)]">
            Editor unavailable
          </h1>
          <p className="mt-3 text-sm text-[var(--dd-color-ink-soft)]">
            The page editor could not load because the database schema is out of
            date. Reload after migrations finish, or contact the platform admin.
          </p>
          <p className="mt-6">
            <Link
              href="/dashboard"
              className="text-sm text-[var(--dd-color-ink-soft)] underline-offset-2 hover:underline"
            >
              ← Briefs
            </Link>
          </p>
        </main>
      );
    }
    notFound();
  }

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-10">
      <header className="mb-8">
        <p className="text-sm font-medium tracking-wide text-[var(--dd-color-accent)] uppercase">
          Direct Deals
        </p>
        <div className="mt-1 flex flex-wrap items-baseline justify-between gap-3">
          <h1 className="text-3xl font-bold tracking-tight text-[var(--dd-color-ink)]">
            Edit {result.data.displayName}
          </h1>
          <Link
            href="/dashboard"
            className="text-sm text-[var(--dd-color-ink-soft)] underline-offset-2 hover:underline"
          >
            ← Briefs
          </Link>
        </div>
        <p className="mt-2 text-sm text-[var(--dd-color-ink-soft)]">
          @{result.data.handle}
        </p>
        {result.data.visibility === 'pending_review' ? (
          <p
            className="mt-4 rounded-[var(--dd-radius-md)] border border-[var(--dd-color-border)] bg-[var(--dd-color-surface)] px-4 py-3 text-sm text-[var(--dd-color-ink)]"
            role="status"
            data-testid="pending-review-banner"
          >
            Your page is under review. Visitors see a 404 until an admin approves it.
            {result.data.ownershipVerificationCode ? (
              <>
                {' '}
                Add <strong>{result.data.ownershipVerificationCode}</strong> to your
                Instagram or TikTok bio (or keep your proof link updated) so we can
                verify ownership.
              </>
            ) : null}
          </p>
        ) : null}
      </header>

      <PageEditor
        initial={result.data}
        staleAfterDays={env.STATS_STALE_AFTER_DAYS}
        isPlatformAdmin={session.roles.isPlatformAdmin}
        initialTab={initialTab}
      />
    </main>
  );
}
