import type { Metadata } from 'next';
import Link from 'next/link';
import { connection } from 'next/server';

import { isAuthConfigured } from '@/src/server/auth-configured';

import { VerifyResendForm } from './verify-resend-form';

/** Auth UI reads env — allow blocking under cacheComponents. */
export const instant = false;

export const metadata: Metadata = {
  title: 'Check your email',
  robots: { index: false, follow: false },
};

export default async function VerifyPage() {
  await connection();
  const configured = isAuthConfigured();

  return (
    <main className="flex flex-1 flex-col items-center justify-center px-6 py-16">
      <div className="w-full max-w-md text-center">
        <p className="text-sm font-medium tracking-wide text-[var(--dd-color-accent)] uppercase">
          Direct Deals
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-[var(--dd-color-ink)]">
          Check your email
        </h1>
        <p className="mt-4 text-[var(--dd-color-ink-soft)]" data-testid="verify-neutral-copy">
          If this email can sign in, we sent a link. It expires in 30 minutes.
        </p>

        <VerifyResendForm disabled={!configured} />

        <p className="mt-8 text-sm text-[var(--dd-color-muted)]">
          <Link href="/login" className="underline-offset-2 hover:underline">
            Use a different email
          </Link>
        </p>
      </div>
    </main>
  );
}
