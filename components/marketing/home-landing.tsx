import Image from 'next/image';
import Link from 'next/link';

import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/src/lib/utils';

const STEPS = [
  {
    n: '1',
    title: 'Creator public page',
    body: 'Every creator gets a clear /@handle page — bio, packages, dated stats, and no-go categories.',
  },
  {
    n: '2',
    title: 'Brands send a brief',
    body: 'From that page, brands submit a deal brief. No brand login. Serious intent, not cold DMs.',
  },
  {
    n: '3',
    title: 'Gatekeeper screens it',
    body: 'Every brief is checked for brand legitimacy, budget fit, and no-go conflicts before it reaches you.',
  },
  {
    n: '4',
    title: 'You or your agency decide',
    body: 'Accept shares contacts so the deal continues. Decline sends a polite auto-email. Humans decide — never Gatekeeper.',
  },
] as const;

export function HomeLanding() {
  return (
    <div className="dd-home relative flex min-h-full flex-1 flex-col overflow-x-hidden">
      <header className="dd-home-nav absolute inset-x-0 top-0 z-20 mx-auto flex w-full max-w-[var(--dd-content-max)] items-center justify-between px-5 py-5 sm:px-8">
        <Link
          href="/"
          className="group flex items-center gap-3 no-underline"
          aria-label="Direct Deals home"
        >
          <Image
            src="/brand/logo-mark.svg"
            alt=""
            width={40}
            height={40}
            className="h-9 w-9 rounded-[var(--dd-radius-md)] transition-transform duration-500 ease-out group-hover:scale-[1.04] sm:h-10 sm:w-10"
            priority
          />
          <span className="font-[family-name:var(--dd-font-display)] text-lg font-semibold tracking-tight text-[var(--dd-color-paper)] sm:text-xl sm:text-[var(--dd-color-ink)]">
            Direct <span className="text-[var(--dd-color-accent)]">Deals</span>
          </span>
        </Link>
        <Link
          href="/login"
          className={cn(
            buttonVariants({ variant: 'outline', size: 'sm' }),
            'dd-home-fade border-[rgb(246_244_239_/_0.35)] bg-[rgb(246_244_239_/_0.12)] text-[var(--dd-color-paper)] hover:bg-[rgb(246_244_239_/_0.2)] sm:border-[var(--dd-color-border)] sm:bg-[var(--dd-color-surface)] sm:text-[var(--dd-color-ink)] sm:hover:bg-[var(--dd-color-paper)]',
          )}
        >
          Sign in
        </Link>
      </header>

      <main className="relative flex flex-1 flex-col">
        <section
          className="dd-home-hero relative isolate flex min-h-[100svh] flex-col justify-end overflow-hidden sm:justify-center"
          aria-labelledby="home-brand"
        >
          <div className="dd-home-atmosphere absolute inset-0" aria-hidden="true" />

          <div className="dd-home-doorway absolute inset-0" aria-hidden="true">
            <div className="dd-home-doorway-wash absolute inset-y-0 right-0 w-full bg-[var(--dd-color-ink)] sm:w-[46%] lg:w-[44%]" />
            {/*
              Paper doorway cutout is desktop-only. On mobile the ink wash is the
              full-bleed mark; the large cutout read as a stuck white card over the hero.
            */}
            <div className="absolute inset-y-[14%] right-[4%] hidden aspect-[4/5] w-[min(38vw,26rem)] sm:block lg:right-[7%] lg:w-[min(34vw,28rem)]">
              <div className="absolute inset-[10%] rounded-t-[46%] rounded-b-[18%] bg-[var(--dd-color-paper)]" />
              <svg
                className="dd-home-arrow absolute left-[36%] top-[44%] h-[20%] w-[48%]"
                viewBox="0 0 168 96"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  d="M8 48h128m-36-36 36 36-36 36"
                  stroke="#E8743B"
                  strokeWidth="18"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <div className="dd-home-mark-glow absolute bottom-[18%] right-[8%] h-28 w-28 rounded-full bg-[var(--dd-color-accent)]/30 blur-3xl sm:bottom-[10%] sm:right-[10%] sm:h-52 sm:w-52 sm:bg-[var(--dd-color-accent)]/25" />
          </div>

          <div className="relative z-10 mx-auto flex w-full max-w-[var(--dd-content-max)] flex-1 flex-col justify-center px-5 pb-16 pt-28 sm:px-8 sm:pb-20 sm:pt-24">
            <div className="dd-home-hero-copy max-w-[20rem] sm:max-w-md lg:max-w-lg">
              <h1
                id="home-brand"
                className="dd-home-fade font-[family-name:var(--dd-font-display)] text-[clamp(2.75rem,9vw,4.75rem)] font-bold leading-[0.92] tracking-[-0.045em] text-[var(--dd-color-paper)] sm:text-[var(--dd-color-ink)]"
              >
                Direct{' '}
                <span className="text-[var(--dd-color-accent)]">Deals</span>
              </h1>
              <p className="dd-home-fade dd-home-fade-delay-1 mt-6 text-xl font-medium leading-snug text-[var(--dd-color-paper)] sm:text-2xl sm:text-[var(--dd-color-ink)]">
                Brand deals, straight to creators.
              </p>
              <p className="dd-home-fade dd-home-fade-delay-2 mt-4 max-w-md text-base leading-relaxed text-[rgb(246_244_239_/_0.82)] sm:text-lg sm:text-[var(--dd-color-ink-soft)]">
                Screened by Gatekeeper. Approved by you and your agency.
              </p>
              <div className="dd-home-fade dd-home-fade-delay-3 mt-9 flex flex-wrap items-center gap-3">
                <Link href="/@alexsample" className={cn(buttonVariants({ size: 'lg' }))}>
                  See an example creator page
                </Link>
                <Link
                  href="/login"
                  className={cn(
                    buttonVariants({ variant: 'outline', size: 'lg' }),
                    'border-[rgb(246_244_239_/_0.35)] bg-[rgb(246_244_239_/_0.08)] text-[var(--dd-color-paper)] hover:bg-[rgb(246_244_239_/_0.16)] sm:border-[var(--dd-color-border)] sm:bg-[var(--dd-color-surface)] sm:text-[var(--dd-color-ink)] sm:hover:bg-[var(--dd-color-paper)]',
                  )}
                >
                  Creators: create your page
                </Link>
              </div>
            </div>
          </div>
        </section>

        <section
          id="how-it-works"
          className="relative z-10 border-t border-[var(--dd-color-border)] bg-[var(--dd-color-paper)]"
          aria-labelledby="how-it-works-heading"
        >
          <div className="mx-auto w-full max-w-[var(--dd-content-max)] px-5 py-16 sm:px-8 sm:py-20">
            <div className="max-w-2xl">
              <h2
                id="how-it-works-heading"
                className="font-[family-name:var(--dd-font-display)] text-3xl font-semibold tracking-tight text-[var(--dd-color-ink)] sm:text-4xl"
              >
                How it works
              </h2>
              <p className="mt-3 text-base leading-relaxed text-[var(--dd-color-ink-soft)] sm:text-lg">
                Public page → brief → Gatekeeper → your decision.
              </p>
            </div>

            <ol className="dd-home-steps mt-12 list-none sm:mt-14">
              {STEPS.map((step, index) => (
                <li
                  key={step.n}
                  className="dd-home-step grid gap-2 border-t border-[var(--dd-color-border)] py-8 first:border-t-0 first:pt-0 sm:grid-cols-[3.25rem_minmax(0,1fr)] sm:gap-6 sm:py-9"
                  style={{ animationDelay: `${160 + index * 90}ms` }}
                >
                  <span
                    className="font-[family-name:var(--dd-font-display)] text-2xl font-semibold tabular-nums leading-none text-[var(--dd-color-accent)] sm:text-3xl"
                    aria-hidden="true"
                  >
                    {step.n}
                  </span>
                  <div>
                    <h3 className="font-[family-name:var(--dd-font-display)] text-xl font-semibold tracking-tight text-[var(--dd-color-ink)] sm:text-2xl">
                      <span className="sr-only">Step {step.n}. </span>
                      {step.title}
                    </h3>
                    <p className="mt-2 max-w-2xl text-base leading-relaxed text-[var(--dd-color-ink-soft)]">
                      {step.body}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--dd-color-border)] px-5 py-6 text-center text-sm text-[var(--dd-color-muted)] sm:px-8">
        <p>
          Direct Deals · brands send briefs · Gatekeeper screens · creators and agencies decide
        </p>
        <p className="mt-2">
          <Link href="/privacy" className="underline-offset-2 hover:underline">
            Privacy
          </Link>
          {' · '}
          <Link href="/terms" className="underline-offset-2 hover:underline">
            Terms
          </Link>
        </p>
      </footer>
    </div>
  );
}
