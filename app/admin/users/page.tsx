import type { Metadata } from 'next';
import { connection } from 'next/server';

import { UserAdminActions } from '@/components/admin/user-admin-actions';
import { getDb } from '@/src/db/client';
import { listAdminAgencies, listAdminUsers } from '@/src/modules/admin';
import { requireAdminPageSession } from '@/src/server/require-admin';

export const instant = false;

export const metadata: Metadata = {
  title: 'Admin · Users',
  robots: { index: false, follow: false },
};

export default async function AdminUsersPage() {
  await connection();
  const admin = await requireAdminPageSession();
  if (!admin) return null;

  let users: Awaited<ReturnType<typeof listAdminUsers>> = [];
  let agencies: Awaited<ReturnType<typeof listAdminAgencies>> = [];
  if (process.env.DATABASE_URL) {
    try {
      const db = getDb();
      [users, agencies] = await Promise.all([
        listAdminUsers(db, {}),
        listAdminAgencies(db, {}),
      ]);
    } catch {
      // empty
    }
  }

  return (
    <main className="space-y-10">
      <section>
        <h1 className="text-2xl font-bold text-[var(--dd-color-ink)]">Users</h1>
        <ul className="mt-4 space-y-3">
          {users.map((u) => (
            <li
              key={u.id}
              className="rounded border border-[var(--dd-color-border)] px-4 py-3 text-sm"
            >
              <p className="font-medium text-[var(--dd-color-ink)]">{u.email}</p>
              <p className="text-xs text-[var(--dd-color-muted)]">
                {u.isPlatformAdmin ? 'admin' : 'user'}
                {u.disabledAt ? ' · disabled' : ''}
                {u.name ? ` · ${u.name}` : ''}
              </p>
              <UserAdminActions
                userId={u.id}
                isPlatformAdmin={u.isPlatformAdmin}
                disabled={Boolean(u.disabledAt)}
              />
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="text-xl font-semibold text-[var(--dd-color-ink)]">Agencies</h2>
        <ul className="mt-4 space-y-3">
          {agencies.length === 0 ? (
            <li className="text-sm text-[var(--dd-color-ink-soft)]">No agencies.</li>
          ) : (
            agencies.map((a) => (
              <li
                key={a.id}
                className="rounded border border-[var(--dd-color-border)] px-4 py-3 text-sm"
              >
                <p className="font-medium">{a.name}</p>
                <p className="text-xs text-[var(--dd-color-muted)]">
                  /{a.slug} · {a.memberCount} members
                  {a.websiteUrl ? ` · ${a.websiteUrl}` : ''}
                </p>
              </li>
            ))
          )}
        </ul>
      </section>
    </main>
  );
}
