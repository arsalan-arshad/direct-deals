import type { Metadata } from 'next';
import Link from 'next/link';
import { connection } from 'next/server';
import { redirect } from 'next/navigation';

import { getDb } from '@/src/db/client';
import { resolveRolesForProductUser } from '@/src/modules/auth';
import { auth, isAuthConfigured } from '@/src/server/auth';
import { postLoginPath, safeInternalNextPath } from '@/src/server/post-login-path';

import { AdminLoginForm } from './admin-login-form';
import { LoginForm } from './login-form';

/** Auth UI reads env + searchParams — allow blocking under cacheComponents. */
export const instant = false;

export const metadata: Metadata = {
  title: 'Sign in',
  robots: { index: false, follow: false },
};

const ERROR_COPY: Record<string, string> = {
  Configuration: 'Sign-in is not configured on this environment.',
  // Never reveal invite status (email enumeration).
  AccessDenied: 'If this email can sign in, we sent a link. Check your email, or try again.',
  Verification: 'The sign-in link is invalid or has expired. Request a new one.',
  CredentialsSignin: 'Invalid email or password.',
  Default: 'Something went wrong signing in. Try again.',
};

type PageProps = {
  searchParams: Promise<{ error?: string; next?: string }>;
};

export default async function LoginPage({ searchParams }: PageProps) {
  await connection();
  const params = await searchParams;
  const configured = isAuthConfigured();
  const nextPath = safeInternalNextPath(params.next);

  if (configured) {
    const session = await auth();
    if (session?.user?.id) {
      let roles = null;
      if (session.productUserId) {
        roles = await resolveRolesForProductUser(getDb(), session.productUserId);
      }
      redirect(
        postLoginPath({
          isPlatformAdmin: session.isPlatformAdmin === true,
          roles,
          next: nextPath,
        }),
      );
    }
  }

  const errorKey = params.error;
  const errorMessage =
    errorKey && ERROR_COPY[errorKey]
      ? ERROR_COPY[errorKey]
      : errorKey
        ? ERROR_COPY.Default
        : null;

  return (
    <main className="flex flex-1 flex-col items-center justify-center px-6 py-16">
      <div className="w-full max-w-md">
        <p className="text-sm font-medium tracking-wide text-[var(--dd-color-accent)] uppercase">
          Direct Deals
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-[var(--dd-color-ink)]">
          Sign in to Direct Deals
        </h1>
        <p className="mt-3 text-sm text-[var(--dd-color-ink-soft)]">
          Creators and agencies: request a magic link to create or manage your page.
        </p>

        {!configured ? (
          <p
            className="mt-6 rounded-[var(--dd-radius-md)] border border-[var(--dd-color-border)] bg-[var(--dd-color-surface)] px-4 py-3 text-sm text-[var(--dd-color-ink-soft)]"
            role="status"
            data-testid="auth-not-configured"
          >
            Sign-in is not configured. Set <code className="font-mono text-xs">AUTH_SECRET</code>{' '}
            and <code className="font-mono text-xs">DATABASE_URL</code> (see{' '}
            <code className="font-mono text-xs">.env.example</code>).
          </p>
        ) : null}

        {errorMessage ? (
          <p
            className="mt-6 text-sm text-[var(--dd-color-ink-soft)]"
            role="alert"
            data-testid="login-query-error"
          >
            {errorMessage}
          </p>
        ) : null}

        <LoginForm disabled={!configured} />

        <div className="mt-10 border-t border-[var(--dd-color-border)] pt-8">
          <h2 className="text-lg font-semibold text-[var(--dd-color-ink)]">Platform admin</h2>
          <p className="mt-1 text-sm text-[var(--dd-color-ink-soft)]">
            Admins sign in with email and password (not magic link).
          </p>
          <AdminLoginForm disabled={!configured} nextPath={nextPath ?? undefined} />
        </div>

        <p className="mt-8 text-sm text-[var(--dd-color-muted)]">
          <Link href="/" className="underline-offset-2 hover:underline">
            Back to home
          </Link>
          {' · '}
          <Link href="/privacy" className="underline-offset-2 hover:underline">
            Privacy
          </Link>
          {' · '}
          <Link href="/terms" className="underline-offset-2 hover:underline">
            Terms
          </Link>
        </p>
      </div>
    </main>
  );
}
