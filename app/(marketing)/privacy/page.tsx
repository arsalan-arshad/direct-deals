import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Privacy',
  description: 'How Direct Deals uses brand and creator data.',
};

export default function PrivacyPage() {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-6 py-12">
      <p className="text-sm font-medium tracking-wide text-[var(--dd-color-accent)] uppercase">
        Direct Deals
      </p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight text-[var(--dd-color-ink)]">
        Privacy
      </h1>
      <p className="mt-2 text-sm text-[var(--dd-color-muted)]">Last updated: 5 Dec 2026</p>

      <div className="mt-8 space-y-6 text-[var(--dd-color-ink-soft)] leading-relaxed">
        <section>
          <h2 className="text-lg font-semibold text-[var(--dd-color-ink)]">What we collect</h2>
          <p className="mt-2">
            Brands submit deal briefs (brand name, website, contact name and email, budget band,
            dates, and a short message). Creators and agencies create accounts with an email magic
            link and may store profile text, follower stats they enter, packages, and no-go lists.
          </p>
        </section>
        <section>
          <h2 className="text-lg font-semibold text-[var(--dd-color-ink)]">Why we collect it</h2>
          <p className="mt-2">
            To deliver briefs to the right creator or agency, screen them with Gatekeeper, send
            status emails, and let humans Accept or Decline. We do not sell personal data.
          </p>
        </section>
        <section>
          <h2 className="text-lg font-semibold text-[var(--dd-color-ink)]">Processors</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>
              <strong>LLM providers (Gemini, Groq)</strong> — brief text for screening only. We send
              email domain, not full contact email; we strip emails and phone numbers from free text
              before prompts.
            </li>
            <li>
              <strong>Resend</strong> — transactional email delivery.
            </li>
            <li>
              <strong>Railway / Postgres</strong> — application hosting and database.
            </li>
          </ul>
        </section>
        <section>
          <h2 className="text-lg font-semibold text-[var(--dd-color-ink)]">Retention &amp; deletion</h2>
          <p className="mt-2">
            Briefs and account data are kept while the product is in active use for pilots. To delete
            a brief&apos;s brand data or close an account, email{' '}
            <a className="underline" href="mailto:hello@arsalandev.studio">
              hello@arsalandev.studio
            </a>
            .
          </p>
        </section>
        <section>
          <h2 className="text-lg font-semibold text-[var(--dd-color-ink)]">Contacts before Accept</h2>
          <p className="mt-2">
            Brand contact details are not shown to creators or agencies until a brief is Accepted.
            Demo/mockup pages never accept briefs.
          </p>
        </section>
      </div>

      <p className="mt-10 text-sm">
        <Link href="/" className="underline-offset-2 hover:underline">
          Home
        </Link>
        {' · '}
        <Link href="/terms" className="underline-offset-2 hover:underline">
          Terms
        </Link>
      </p>
    </main>
  );
}
