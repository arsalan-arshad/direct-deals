import type { Metadata } from 'next';
import { connection } from 'next/server';

import { getDb } from '@/src/db/client';
import { listAdminEmailLog } from '@/src/modules/admin';
import { requireAdminPageSession } from '@/src/server/require-admin';

export const instant = false;

export const metadata: Metadata = {
  title: 'Admin · Emails',
  robots: { index: false, follow: false },
};

export default async function AdminEmailsPage() {
  await connection();
  const admin = await requireAdminPageSession();
  if (!admin) return null;

  let rows: Awaited<ReturnType<typeof listAdminEmailLog>> = [];
  if (process.env.DATABASE_URL) {
    try {
      rows = await listAdminEmailLog(getDb());
    } catch {
      rows = [];
    }
  }

  return (
    <main>
      <h1 className="text-2xl font-bold">Email log</h1>
      <p className="mt-2 text-sm text-[var(--dd-color-muted)]">
        Recipient addresses are hashed. No plain-text PII.
      </p>
      <ul className="mt-6 space-y-2 text-sm">
        {rows.map((r) => (
          <li key={r.id} className="rounded border px-3 py-2">
            <span className="font-medium">{r.emailType}</span> · {r.status}
            <span className="text-[var(--dd-color-muted)]">
              {' '}
              · hash {r.recipientHash.slice(0, 12)}…
              {r.briefId ? ` · brief ${r.briefId.slice(0, 8)}` : ''}
              {r.status === 'failed' && r.providerErrorCode
                ? ` · ${r.providerErrorCode}`
                : ''}
              {' · '}
              {r.createdAt.toISOString()}
            </span>
          </li>
        ))}
      </ul>
    </main>
  );
}
