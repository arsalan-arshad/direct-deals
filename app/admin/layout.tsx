import type { ReactNode } from 'react';
import Link from 'next/link';
import { connection } from 'next/server';

import { requireAdminPageSession } from '@/src/server/require-admin';

export const instant = false;

const NAV = [
  { href: '/admin', label: 'Overview' },
  { href: '/admin/pages', label: 'Pages' },
  { href: '/admin/users', label: 'Users' },
  { href: '/admin/briefs', label: 'Briefs' },
  { href: '/admin/demos', label: 'Demos' },
  { href: '/admin/emails', label: 'Emails' },
  { href: '/admin/audit', label: 'Audit' },
] as const;

export default async function AdminLayout({ children }: { children: ReactNode }) {
  await connection();
  await requireAdminPageSession();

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
