import Link from 'next/link';

import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/src/lib/utils';

export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col items-center justify-center px-6 py-16 text-center">
      <h1 className="text-2xl font-bold tracking-tight text-[var(--dd-color-ink)]">
        Page not found
      </h1>
      <p className="mt-3 text-[var(--dd-color-ink-soft)]">
        That creator page is not available, or the link is incorrect.
      </p>
      <Link href="/" className={cn(buttonVariants(), 'mt-8')}>
        Back to Direct Deals
      </Link>
    </main>
  );
}
