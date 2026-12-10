import type { Metadata } from 'next';
import Link from 'next/link';
import { connection } from 'next/server';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';

import { BriefForm } from '@/components/briefs/brief-form';
import { SchemaUnavailableNotice } from '@/components/creator-page/schema-unavailable';
import { getDb } from '@/src/db/client';
import { budgetRangesForCurrency } from '@/src/modules/briefs';
import { getPublicCreatorPageByHandle } from '@/src/modules/creators';

/** DB-backed page: allow blocking render under cacheComponents (Next.js 16). */
export const instant = false;

type PageProps = {
  params: Promise<{ handle: string }>;
  searchParams: Promise<{ package?: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { handle } = await params;
  await connection();
  if (!process.env.DATABASE_URL) {
    return { title: 'Send a brief', robots: { index: false, follow: false } };
  }
  const result = await getPublicCreatorPageByHandle(getDb(), handle);
  if (!result.ok || !result.page.briefsEnabled) {
    return { title: 'Not found', robots: { index: false, follow: false } };
  }
  return {
    title: `Send a brief to ${result.page.displayName}`,
    robots: { index: false, follow: false },
  };
}

export default async function BriefFormPage({ params, searchParams }: PageProps) {
  const { handle } = await params;
  const { package: packageId } = await searchParams;
  await connection();
  if (!process.env.DATABASE_URL) notFound();

  const result = await getPublicCreatorPageByHandle(getDb(), handle);
  if (!result.ok) {
    if (result.code === 'unavailable') {
      return <SchemaUnavailableNotice title="Brief form temporarily unavailable" />;
    }
    notFound();
  }
  const page = result.page;
  if (!page.briefsEnabled) notFound();

  const initialPackageId =
    packageId && page.packages.some((p) => p.id === packageId) ? packageId : null;

  return (
    <main className="relative mx-auto flex w-full max-w-lg flex-1 flex-col px-4 py-12 sm:px-6">
      <p className="text-sm text-[var(--dd-color-muted)]">
        <Link href={`/@${page.handle}`} className="underline-offset-2 hover:underline">
          ← Back to {page.displayName}
        </Link>
      </p>
      <h1 className="mt-4 font-[family-name:var(--dd-font-display)] text-2xl font-bold tracking-tight text-[var(--dd-color-ink)]">
        Send a brief to {page.displayName}
      </h1>
      {/*
        Suspense: BriefForm reads useSearchParams so soft-nav Select → form
        keeps the chosen package (docs/SCREENS.md S2 → S4). Key remounts when
        the SSR ?package= value changes.
      */}
      <Suspense
        fallback={
          <p className="mt-8 text-sm text-[var(--dd-color-muted)]" role="status">
            Loading brief form…
          </p>
        }
      >
        <BriefForm
          key={initialPackageId ?? 'not_sure'}
          handle={page.handle}
          displayName={page.displayName}
          agencyName={page.managedBy?.name ?? null}
          packages={page.packages.map((p) => ({
            id: p.id,
            title: p.title,
            priceLabel: p.priceLabel,
          }))}
          budgetRanges={budgetRangesForCurrency(page.currency)}
          initialPackageId={initialPackageId}
        />
      </Suspense>
    </main>
  );
}
