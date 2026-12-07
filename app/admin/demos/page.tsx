import type { Metadata } from 'next';
import { connection } from 'next/server';

import { DemoAdminPanel } from '@/components/admin/demo-admin-panel';
import { getDb } from '@/src/db/client';
import { listAdminPages } from '@/src/modules/admin';
import { requireAdminPageSession } from '@/src/server/require-admin';

export const instant = false;

export const metadata: Metadata = {
  title: 'Admin · Demos',
  robots: { index: false, follow: false },
};

export default async function AdminDemosPage() {
  await connection();
  const admin = await requireAdminPageSession();
  if (!admin) return null;

  let demos: Awaited<ReturnType<typeof listAdminPages>> = [];
  if (process.env.DATABASE_URL) {
    try {
      demos = await listAdminPages(getDb(), { visibility: 'demo_private' });
    } catch {
      demos = [];
    }
  }

  return (
    <main>
      <h1 className="text-2xl font-bold">Demo pages</h1>
      <p className="mt-2 text-sm text-[var(--dd-color-ink-soft)]">
        Create, rotate tokens, record consent, or disable unofficial mockups.
      </p>
      <DemoAdminPanel demos={demos.map((d) => ({ id: d.id, handle: d.handle, displayName: d.displayName }))} />
    </main>
  );
}
