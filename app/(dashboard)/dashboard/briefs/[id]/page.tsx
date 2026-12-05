import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';

import { DecisionActions } from '@/components/dashboard/decision-actions';
import { GatekeeperPanel } from '@/components/dashboard/gatekeeper-panel';
import { InternalNoteForm } from '@/components/dashboard/internal-note-form';
import { getDb } from '@/src/db/client';
import { getDashboardBriefDetail } from '@/src/modules/briefs';
import { requireDashboardSession } from '@/src/server/require-session';

export const instant = false;

export const metadata: Metadata = {
  title: 'Brief',
  robots: { index: false, follow: false },
};

type Params = { params: Promise<{ id: string }> };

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

function campaignLabel(brief: {
  campaignFlexible: boolean;
  campaignStart: string | null;
  campaignEnd: string | null;
}): string {
  if (brief.campaignFlexible) return 'Flexible';
  if (brief.campaignStart && brief.campaignEnd) {
    return `${brief.campaignStart} – ${brief.campaignEnd}`;
  }
  if (brief.campaignStart) return brief.campaignStart;
  return 'Not specified';
}

export default async function BriefDetailPage({ params }: Params) {
  await connection();
  const session = await requireDashboardSession();
  const { id } = await params;

  if (!session.roles || !process.env.DATABASE_URL) {
    notFound();
  }

  let result;
  try {
    result = await getDashboardBriefDetail({
      db: getDb(),
      roles: session.roles,
      briefId: id,
    });
  } catch {
    notFound();
  }

  if (!result.ok) {
    notFound();
  }

  const brief = result.brief;

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-10">
      <p className="text-sm">
        <Link
          href="/dashboard"
          className="text-[var(--dd-color-accent)] hover:underline"
        >
          ← Briefs
        </Link>
      </p>

      <header className="mt-4">
        <h1 className="text-3xl font-bold tracking-tight text-[var(--dd-color-ink)]">
          {brief.brandName}
        </h1>
        <p className="mt-1 text-sm text-[var(--dd-color-ink-soft)]">
          <a
            href={brief.brandWebsiteUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="underline-offset-2 hover:underline"
          >
            {brief.brandWebsiteUrl} ↗
          </a>
        </p>
        <p className="mt-3 text-sm">
          Status:{' '}
          <span className="font-medium">{statusLabel(brief.status)}</span>
          {brief.agencyName ? (
            <span className="text-[var(--dd-color-muted)]">
              {' '}
              · {brief.creatorDisplayName} (Managed by {brief.agencyName})
            </span>
          ) : (
            <span className="text-[var(--dd-color-muted)]">
              {' '}
              · {brief.creatorDisplayName}
            </span>
          )}
        </p>
      </header>

      <dl className="mt-8 grid gap-4 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-[var(--dd-color-muted)]">Package</dt>
          <dd className="mt-1 font-medium">
            {brief.packageTitle ?? 'Not sure'}
          </dd>
        </div>
        <div>
          <dt className="text-[var(--dd-color-muted)]">Campaign dates</dt>
          <dd className="mt-1 font-medium">{campaignLabel(brief)}</dd>
        </div>
        <div>
          <dt className="text-[var(--dd-color-muted)]">Budget range</dt>
          <dd className="mt-1 font-medium">{brief.budgetRangeLabel}</dd>
        </div>
        <div>
          <dt className="text-[var(--dd-color-muted)]">Product</dt>
          <dd className="mt-1 font-medium">
            {brief.productUrl ? (
              <a
                href={brief.productUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="underline-offset-2 hover:underline"
              >
                {brief.productUrl} ↗
              </a>
            ) : (
              '—'
            )}
          </dd>
        </div>
      </dl>

      {brief.message ? (
        <section className="mt-6">
          <h2 className="text-sm text-[var(--dd-color-muted)]">Message</h2>
          <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[var(--dd-color-ink)]">
            {brief.message}
          </p>
        </section>
      ) : null}

      <GatekeeperPanel brief={brief} />

      <section className="mt-6 rounded-[var(--dd-radius-md)] border border-[var(--dd-color-border)] bg-[var(--dd-color-paper)] px-4 py-3 text-sm">
        {brief.contactsHidden ? (
          <p className="text-[var(--dd-color-ink-soft)]">
            Contact details: hidden until you accept
          </p>
        ) : (
          <div>
            <p className="font-medium text-[var(--dd-color-ink)]">
              Contact details
            </p>
            <p className="mt-1 text-[var(--dd-color-ink-soft)]">
              {brief.contactName} · {brief.contactEmail}
            </p>
          </div>
        )}
      </section>

      <InternalNoteForm
        briefId={brief.id}
        initialNote={brief.internalNote}
      />

      <DecisionActions
        briefId={brief.id}
        canDecide={brief.canDecide}
        blockedReason={brief.decideBlockedReason}
      />
    </main>
  );
}
