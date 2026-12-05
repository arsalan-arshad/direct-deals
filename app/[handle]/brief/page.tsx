import type { Metadata } from 'next';
import Link from 'next/link';
import { connection } from 'next/server';
import { notFound } from 'next/navigation';

import { buttonVariants } from '@/components/ui/button';
import { getDb } from '@/src/db/client';
import { getPublicCreatorPageByHandle } from '@/src/modules/creators';
import { cn } from '@/src/lib/utils';

/** DB-backed stub: allow blocking render under cacheComponents (Next.js 16). */
export const instant = false;

type PageProps = {
  params: Promise<{ handle: string }>;
  searchParams: Promise<{ package?: string }>;
};

/**
 * Phase 2 stub: brief CTA target exists so Select / Send a brief link somewhere.
 * Full form lands in Phase 4 (prompts/04).
 */
export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { handle } = await params;
  await connection();
  if (!process.env.DATABASE_URL) {
    return { title: 'Send a brief', robots: { index: false, follow: false } };
  }
  const page = await getPublicCreatorPageByHandle(getDb(), handle);
  if (!page || !page.briefsEnabled) {
    return { title: 'Not found', robots: { index: false, follow: false } };
  }
  return {
    title: `Send a brief to ${page.displayName}`,
    robots: { index: false, follow: false },
  };
}

export default async function BriefStubPage({ params, searchParams }: PageProps) {
  const { handle } = await params;
  const { package: packageId } = await searchParams;
  await connection();
  if (!process.env.DATABASE_URL) notFound();

  const page = await getPublicCreatorPageByHandle(getDb(), handle);
  if (!page || !page.briefsEnabled) notFound();

  const selected = packageId
    ? page.packages.find((p) => p.id === packageId)
    : undefined;

  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col px-4 py-12 sm:px-6">
      <p className="text-sm text-[var(--dd-color-muted)]">
        <Link href={`/@${page.handle}`} className="underline-offset-2 hover:underline">
          ← Back to @{page.handle}
        </Link>
      </p>
      <h1 className="mt-4 text-2xl font-bold tracking-tight text-[var(--dd-color-ink)]">
        Send a brief to {page.displayName}
      </h1>
      <p className="mt-3 text-[var(--dd-color-ink-soft)]">
        The brand brief form is coming next. Your package selection is ready to pre-fill when
        it ships.
      </p>
      {selected ? (
        <p className="mt-4 rounded-[var(--dd-radius-md)] border border-[var(--dd-color-border)] bg-[var(--dd-color-surface)] p-4 text-sm text-[var(--dd-color-ink)]">
          Selected package: <strong>{selected.title}</strong>
          <span className="mt-1 block text-[var(--dd-color-muted)]">{selected.priceLabel}</span>
        </p>
      ) : null}
      <Link
        href={`/@${page.handle}`}
        className={cn(buttonVariants({ variant: 'outline' }), 'mt-8 w-fit')}
      >
        Return to page
      </Link>
    </main>
  );
}
