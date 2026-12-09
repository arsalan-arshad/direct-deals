import type { Metadata } from 'next';
import { connection } from 'next/server';

import { getDb } from '@/src/db/client';
import { getAdminOverview } from '@/src/modules/admin';
import { resolveAdminLlmConfigStatus } from '@/src/modules/admin';
import { getEnv } from '@/src/server/env';
import { requireAdminPageSession } from '@/src/server/require-admin';

export const instant = false;

export const metadata: Metadata = {
  title: 'Admin',
  robots: { index: false, follow: false },
};

export default async function AdminOverviewPage() {
  await connection();
  const admin = await requireAdminPageSession();
  if (!admin) return null;

  let counts = {
    users: 0,
    creators: 0,
    pendingReview: 0,
    livePages: 0,
    agencies: 0,
    briefs: 0,
    briefsNew: 0,
    emailsSent: 0,
  };

  if (process.env.DATABASE_URL) {
    try {
      counts = await getAdminOverview(getDb());
    } catch {
      // leave zeros
    }
  }

  const env = getEnv();
  const llm = await resolveAdminLlmConfigStatus({
    geminiApiKey: env.GEMINI_API_KEY,
    groqApiKey: env.GROQ_API_KEY,
    geminiModel: env.GEMINI_MODEL,
    groqModel: env.GROQ_MODEL,
    db: process.env.DATABASE_URL ? getDb() : null,
  });

  const cards = [
    { label: 'Users', value: counts.users },
    { label: 'Creator pages', value: counts.creators },
    { label: 'Pending review', value: counts.pendingReview },
    { label: 'Live pages', value: counts.livePages },
    { label: 'Agencies', value: counts.agencies },
    { label: 'Briefs', value: counts.briefs },
    { label: 'New briefs', value: counts.briefsNew },
    { label: 'Emails sent', value: counts.emailsSent },
  ];

  return (
    <main>
      <h1 className="text-2xl font-bold text-[var(--dd-color-ink)]">Overview</h1>
      <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <li
            key={c.label}
            className="rounded-[var(--dd-radius-md)] border border-[var(--dd-color-border)] bg-[var(--dd-color-surface)] px-4 py-4"
          >
            <p className="text-xs tracking-wide text-[var(--dd-color-muted)] uppercase">
              {c.label}
            </p>
            <p className="mt-1 text-2xl font-semibold text-[var(--dd-color-ink)]">{c.value}</p>
          </li>
        ))}
      </ul>

      <section
        className="mt-8 rounded-[var(--dd-radius-md)] border border-[var(--dd-color-border)] bg-[var(--dd-color-surface)] px-4 py-4"
        data-testid="admin-llm-status"
      >
        <h2 className="text-sm font-semibold tracking-wide text-[var(--dd-color-muted)] uppercase">
          Gatekeeper LLM
        </h2>
        <p className="mt-2 text-sm text-[var(--dd-color-ink)]">
          Gemini: {llm.providers.gemini} ({llm.models.gemini}) · Groq:{' '}
          {llm.providers.groq} ({llm.models.groq})
        </p>
        {llm.lastSuccessAt ? (
          <p className="mt-1 text-xs text-[var(--dd-color-ink-soft)]">
            Last success: {llm.lastSuccessSummary ?? 'ok'} ·{' '}
            {new Date(llm.lastSuccessAt).toLocaleString()}
            {llm.lastSuccessSource === 'database' ? ' · from screening history' : ''}
          </p>
        ) : (
          <p className="mt-1 text-xs text-[var(--dd-color-ink-soft)]">
            No LLM successes recorded yet.
          </p>
        )}
        {llm.lastFailureAt ? (
          <p className="mt-1 text-xs text-[var(--dd-color-ink-soft)]">
            Last failure: {llm.lastFailureSummary ?? 'unknown'} ·{' '}
            {new Date(llm.lastFailureAt).toLocaleString()}
            {llm.lastFailureSource === 'database' ? ' · from screening history' : ''}
            {llm.lastFailureResolved ? ' · resolved (older than last success)' : ''}
          </p>
        ) : (
          <p className="mt-1 text-xs text-[var(--dd-color-ink-soft)]">
            No LLM failures recorded yet.
          </p>
        )}
      </section>
    </main>
  );
}
