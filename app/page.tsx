import Link from 'next/link';

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center px-6 py-16">
      <div className="w-full max-w-xl text-center">
        <p className="text-sm font-medium tracking-wide text-[var(--dd-color-accent)] uppercase">
          deals.arsalandev.studio
        </p>
        <h1 className="mt-3 text-4xl font-bold tracking-tight text-[var(--dd-color-ink)] sm:text-5xl">
          Direct Deals
        </h1>
        <p className="mt-4 text-lg leading-relaxed text-[var(--dd-color-ink-soft)]">
          Brands send deal briefs to creators. Gatekeeper screens every brief. Agencies approve.
        </p>
        <p className="mt-8 text-sm text-[var(--dd-color-muted)]">
          <Link href="/login" className="underline-offset-2 hover:underline">
            Creator / agency sign in
          </Link>
        </p>
      </div>
    </main>
  );
}
