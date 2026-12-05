import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Terms',
  description: 'Terms of use for Direct Deals (pilot).',
};

export default function TermsPage() {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-6 py-12">
      <p className="text-sm font-medium tracking-wide text-[var(--dd-color-accent)] uppercase">
        Direct Deals
      </p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight text-[var(--dd-color-ink)]">
        Terms
      </h1>
      <p className="mt-2 text-sm text-[var(--dd-color-muted)]">Last updated: 5 Dec 2026</p>

      <div className="mt-8 space-y-6 text-[var(--dd-color-ink-soft)] leading-relaxed">
        <p>
          Direct Deals is a pilot product operated by Arsalan. By using the site you agree to these
          plain-English terms.
        </p>
        <section>
          <h2 className="text-lg font-semibold text-[var(--dd-color-ink)]">The service</h2>
          <p className="mt-2">
            Brands may submit briefs on public creator pages. Every brief is screened by Gatekeeper
            (automated advice only). Creators or their agencies Accept or Decline. We do not broker
            payments or contracts in this pilot.
          </p>
        </section>
        <section>
          <h2 className="text-lg font-semibold text-[var(--dd-color-ink)]">Accounts</h2>
          <p className="mt-2">
            Creators and agencies sign in with email magic links. You must only claim pages you are
            authorised to manage. New pages stay private until an admin approves them.
          </p>
        </section>
        <section>
          <h2 className="text-lg font-semibold text-[var(--dd-color-ink)]">Acceptable use</h2>
          <p className="mt-2">
            Do not spam briefs, scrape the site, attempt to bypass rate limits or demo gates, or
            submit illegal content. We may suspend accounts or pages that break these rules.
          </p>
        </section>
        <section>
          <h2 className="text-lg font-semibold text-[var(--dd-color-ink)]">Data</h2>
          <p className="mt-2">
            See our{' '}
            <Link href="/privacy" className="underline">
              Privacy
            </Link>{' '}
            page. For deletion requests: hello@arsalandev.studio.
          </p>
        </section>
        <section>
          <h2 className="text-lg font-semibold text-[var(--dd-color-ink)]">No warranty</h2>
          <p className="mt-2">
            The pilot is provided as-is. Gatekeeper scores are advisory and may be wrong. Humans
            always decide.
          </p>
        </section>
      </div>

      <p className="mt-10 text-sm">
        <Link href="/" className="underline-offset-2 hover:underline">
          Home
        </Link>
        {' · '}
        <Link href="/privacy" className="underline-offset-2 hover:underline">
          Privacy
        </Link>
      </p>
    </main>
  );
}
