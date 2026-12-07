import type { Metadata } from 'next';
import { connection } from 'next/server';

import { getDb } from '@/src/db/client';
import { listAdminAuditLog } from '@/src/modules/admin';
import { requireAdminPageSession } from '@/src/server/require-admin';

export const instant = false;

export const metadata: Metadata = {
  title: 'Admin · Audit',
  robots: { index: false, follow: false },
};

export default async function AdminAuditPage() {
  await connection();
  const admin = await requireAdminPageSession();
  if (!admin) return null;

  let rows: Awaited<ReturnType<typeof listAdminAuditLog>> = [];
  if (process.env.DATABASE_URL) {
    try {
      rows = await listAdminAuditLog(getDb());
    } catch {
      rows = [];
    }
  }

  return (
    <main>
      <h1 className="text-2xl font-bold">Audit log</h1>
      <p className="mt-2 text-sm text-[var(--dd-color-muted)]">
        Who / what / when. Metadata holds IDs and enums only.
      </p>
      <ul className="mt-6 space-y-2 text-sm">
        {rows.map((r) => (
          <li key={r.id} className="rounded border px-3 py-2">
            <span className="font-medium">{r.action}</span> on {r.entityType}{' '}
            {r.entityId.slice(0, 8)}…
            <span className="text-[var(--dd-color-muted)]">
              {' '}
              · {r.actorType}
              {r.actorUserId ? ` ${r.actorUserId.slice(0, 8)}…` : ''}
              {' · '}
              {r.createdAt.toISOString()}
            </span>
          </li>
        ))}
      </ul>
    </main>
  );
}
