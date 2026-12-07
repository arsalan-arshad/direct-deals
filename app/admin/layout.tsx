import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { connection } from 'next/server';
import { notFound } from 'next/navigation';

import { getAdminPageAccess } from '@/src/server/require-admin';

import { AdminLoginForm } from './admin-login-form';

export const instant = false;

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

const NAV = [
  { href: '/admin', label: 'Overview' },
  { href: '/admin/pages', label: 'Pages' },
  { href: '/admin/users', label: 'Users' },
  { href: '/admin/briefs', label: 'Briefs' },
  { href: '/admin/demos', label: 'Demos' },
  { href: '/admin/emails', label: 'Emails' },
  { href: '/admin/audit', label: 'Audit' },
] as const;

function AdminLoginShell({ configured }: { configured: boolean }) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center px-6 py-16">
      <div className="w-full max-w-md">
        <p className="text-sm font-medium tracking-wide text-[var(--dd-color-accent)] uppercase">
          Direct Deals admin
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-[var(--dd-color-ink)]">
          Platform admin sign-in
        </h1>
        <p className="mt-3 text-sm text-[var(--dd-color-ink-soft)]">
          Admins sign in with email and password (not magic link). Creators and
          agencies use{' '}
          <Link href="/login" className="underline-offset-2 hover:underline">
            /login
          </Link>
          .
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

        <AdminLoginForm disabled={!configured} />
      </div>
    </main>
  );
}

export default async function AdminLayout({ children }: { children: ReactNode }) {
  await connection();
  // Proxy gates nested /admin/* (307→/admin or styled 404); this is fallback only.
  const access = await getAdminPageAccess();

  if (access.status === 'auth_not_configured') {
    return <AdminLoginShell configured={false} />;
  }

  if (access.status === 'unauthenticated') {
    return <AdminLoginShell configured />;
  }

  if (access.status === 'forbidden') {
    notFound();
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-6 py-8">
      <header className="border-b border-[var(--dd-color-border)] pb-4">
        <p className="text-sm font-medium tracking-wide text-[var(--dd-color-accent)] uppercase">
          Direct Deals admin
        </p>
        <nav className="mt-3 flex flex-wrap gap-3 text-sm" aria-label="Admin">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="text-[var(--dd-color-ink)] underline-offset-2 hover:underline"
            >
              {item.label}
            </Link>
          ))}
          <Link
            href="/dashboard"
            className="text-[var(--dd-color-muted)] underline-offset-2 hover:underline"
          >
            Dashboard
          </Link>
        </nav>
      </header>
      <div className="flex-1 py-6">{children}</div>
    </div>
  );
}
