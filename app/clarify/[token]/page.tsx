import type { Metadata } from 'next';
import Link from 'next/link';
import { connection } from 'next/server';
import { notFound } from 'next/navigation';

import { ClarifyForm } from '@/components/briefs/clarify-form';
import { getDb } from '@/src/db/client';
import { getClarifyPageByToken } from '@/src/modules/briefs';

/** Token lookup is dynamic. */
export const instant = false;

type PageProps = {
  params: Promise<{ token: string }>;
};

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: 'Quick questions about your brief',
    robots: { index: false, follow: false },
  };
}

export default async function ClarifyPage({ params }: PageProps) {
  const { token: rawToken } = await params;
  await connection();

  if (!process.env.DATABASE_URL) notFound();

  let token: string;
  try {
    token = decodeURIComponent(rawToken);
  } catch {
    notFound();
  }

  const view = await getClarifyPageByToken(getDb(), token);

  if (!view.ok) {
    if (view.code === 'invalid_token') notFound();

    const title =
      view.code === 'token_expired'
        ? 'This link is no longer active'
        : 'These questions were already answered';

    return (
      <main className="mx-auto flex w-full max-w-lg flex-1 flex-col px-4 py-12 sm:px-6">
        <h1 className="font-[family-name:var(--dd-font-display)] text-2xl font-bold tracking-tight text-[var(--dd-color-ink)]">
          {title}
        </h1>
        <p className="mt-3 text-[var(--dd-color-ink-soft)]">
          {view.creatorDisplayName
            ? `Your brief to ${view.creatorDisplayName} is still under review.`
            : 'Your brief is still under review.'}{' '}
          Check the status link from your confirmation email if you have it.
        </p>
        <p className="mt-10 text-sm text-[var(--dd-color-muted)]">
          <Link href="/" className="underline-offset-2 hover:underline">
            ← Direct Deals home
          </Link>
        </p>
      </main>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col px-4 py-12 sm:px-6">
      <ClarifyForm
        token={token}
        creatorDisplayName={view.creatorDisplayName}
        questions={view.questions}
      />
    </main>
  );
}
