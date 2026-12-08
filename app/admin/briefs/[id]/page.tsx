import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';

import { AdminBriefActions } from '@/components/admin/brief-admin-actions';
import { getDb } from '@/src/db/client';
import { getAdminBriefDetail } from '@/src/modules/admin';
import { requireAdminPageSession } from '@/src/server/require-admin';

export const instant = false;

export const metadata: Metadata = {
  title: 'Admin · Brief',
  robots: { index: false, follow: false },
};

export default async function AdminBriefDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const admin = await requireAdminPageSession();
  if (!admin) return null;
  const { id } = await params;

  if (!process.env.DATABASE_URL) notFound();

  let detail;
  try {
    detail = await getAdminBriefDetail(getDb(), id);
  } catch {
    notFound();
  }
  if (!detail) notFound();

  return (
    <main className="space-y-6">
      <Link href="/admin/briefs" className="text-sm underline">
        ← Briefs
      </Link>
      <h1 className="text-2xl font-bold">{detail.brandName}</h1>
      <p className="text-sm text-[var(--dd-color-muted)]">
        @{detail.creatorHandle} · {detail.status} · {detail.screeningState}
        {detail.latestScore != null ? ` · score ${detail.latestScore}` : ''}
      </p>
      <p className="text-sm">Budget: {detail.budgetRange}</p>
      <p className="text-sm">Contact: {detail.contactName} &lt;{detail.contactEmail}&gt;</p>
      {detail.message ? (
        <pre className="whitespace-pre-wrap rounded border p-3 text-sm">{detail.message}</pre>
      ) : null}
      <AdminBriefActions briefId={detail.id} />
      <section>
        <h2 className="text-lg font-semibold">Gatekeeper runs</h2>
        <ul className="mt-3 space-y-3">
          {detail.screeningRuns.map((run) => (
            <li key={run.id} className="rounded border p-3 text-sm">
              <p>
                Run #{run.runNumber} · score {run.score ?? '—'} · {run.recommendation ?? '—'}
                {run.provider ? ` · ${run.provider}` : ''}
                {run.model ? ` / ${run.model}` : ''}
                {run.promptVersion ? ` · ${run.promptVersion}` : ''}
              </p>
              {run.summary ? <p className="mt-1 text-[var(--dd-color-ink-soft)]">{run.summary}</p> : null}
              {run.errorReason ? (
                <p
                  className="mt-2 rounded border border-amber-200 bg-amber-50 px-2 py-1.5 text-xs text-amber-950"
                  data-testid="screening-error-reason"
                >
                  Screening failure (admin): {run.errorReason}
                </p>
              ) : null}
              <pre className="mt-2 max-h-64 overflow-auto rounded bg-[var(--dd-color-surface)] p-2 text-xs">
                {JSON.stringify(run.result, null, 2)}
              </pre>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
