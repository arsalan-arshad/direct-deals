import type { Metadata } from 'next';
import Link from 'next/link';

import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/src/lib/utils';

export const metadata: Metadata = {
  title: 'Not found',
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col items-center justify-center px-6 py-16 text-center">
      <p className="text-sm font-medium tracking-wide text-[var(--dd-color-accent)] uppercase">
        Direct Deals
      </p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight text-[var(--dd-color-ink)]">
        Page not found
      </h1>
      <p className="mt-3 text-[var(--dd-color-ink-soft)]">
        That page is not available, or the link is incorrect.
      </p>
      <Link href="/" className={cn(buttonVariants(), 'mt-8')}>
        Back to home
      </Link>
    </main>
  );
}
