import type { Metadata } from 'next';
import Link from 'next/link';
import { connection } from 'next/server';
import { notFound } from 'next/navigation';

import { getDb } from '@/src/db/client';
import {
  brandStatusLabel,
  getBrandStatusByToken,
  type BrandBriefStatus,
} from '@/src/modules/briefs';
import { formatDisplayDate } from '@/src/modules/creators/public-page';

/** Token lookup is dynamic. */
export const instant = false;

type PageProps = {
  params: Promise<{ token: string }>;
};

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: 'Brief status',
    robots: { index: false, follow: false },
  };
}

function statusCopy(status: BrandBriefStatus): string {
  return brandStatusLabel(status);
}

export default async function BriefStatusPage({ params }: PageProps) {
  const { token: rawToken } = await params;
  await connection();

  if (!process.env.DATABASE_URL) notFound();

  let token: string;
  try {
    token = decodeURIComponent(rawToken);
  } catch {
    notFound();
  }

  const result = await getBrandStatusByToken(getDb(), token);
  if (!result.ok) notFound();

  const { view } = result;
  const submitted = new Date(view.submittedAt);
  const submittedLabel = Number.isNaN(submitted.getTime())
    ? view.submittedAt
    : formatDisplayDate(submitted);

  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col px-4 py-12 sm:px-6">
      <h1 className="font-[family-name:var(--dd-font-display)] text-2xl font-bold tracking-tight text-[var(--dd-color-ink)]">
        Your brief to {view.creatorDisplayName}
      </h1>

      <dl className="mt-8 space-y-4 text-sm">
        <div className="flex justify-between gap-4 border-b border-[var(--dd-color-border)] pb-3">
          <dt className="text-[var(--dd-color-muted)]">Submitted</dt>
          <dd className="font-medium text-[var(--dd-color-ink)]">{submittedLabel}</dd>
        </div>
        <div className="flex justify-between gap-4 border-b border-[var(--dd-color-border)] pb-3">
          <dt className="text-[var(--dd-color-muted)]">Status</dt>
          <dd className="font-medium text-[var(--dd-color-ink)]">{statusCopy(view.status)}</dd>
        </div>
      </dl>

      {view.contactsShared ? (
        <p className="mt-6 text-sm text-[var(--dd-color-ink-soft)]">
          Contact details were shared by email.
        </p>
      ) : null}

      <p className="mt-10 text-sm text-[var(--dd-color-muted)]">
        <Link href="/" className="underline-offset-2 hover:underline">
          ← Direct Deals home
        </Link>
      </p>
    </main>
  );
}
