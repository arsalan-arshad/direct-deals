import Link from 'next/link';

import { Button, buttonVariants } from '@/components/ui/button';
import type { PublicCreatorPageView } from '@/src/modules/creators';
import { cn } from '@/src/lib/utils';

type Props = {
  page: PublicCreatorPageView;
  /** When true, show the unofficial mockup banner (Phase 3 demo). */
  isDemo?: boolean;
  demoLabel?: string;
  /** Full banner sentence from docs/DEMO_PAGES.md (preferred over demoLabel alone). */
  demoBannerText?: string;
  /** Fictional example creator (e.g. @alexsample) — visible banner + noindex. */
  exampleBanner?: boolean;
};

function briefHref(handle: string, packageId?: string): string {
  const base = `/@${handle}/brief`;
  if (!packageId) return base;
  return `${base}?package=${encodeURIComponent(packageId)}`;
}

export function PublicCreatorPage({
  page,
  isDemo = false,
  demoLabel,
  demoBannerText,
  exampleBanner = false,
}: Props) {
  const ctaDisabled = isDemo || !page.briefsEnabled;
  const ctaHref = briefHref(page.handle);
  const bannerText =
    demoBannerText?.trim() ||
    demoLabel?.trim() ||
    'Unofficial mockup';

  return (
    <div className="relative flex min-h-full flex-1 flex-col">
      {isDemo ? (
        <div
          role="status"
          className="border-b border-[var(--dd-demo-banner-border)] bg-[var(--dd-demo-banner-bg)] px-4 py-3 text-center text-sm font-medium text-[var(--dd-demo-banner-fg)]"
        >
          {bannerText}
        </div>
      ) : null}
      {exampleBanner && !isDemo ? (
        <div
          role="status"
          data-testid="example-page-banner"
          className="border-b border-[var(--dd-color-border)] bg-[var(--dd-color-surface)] px-4 py-3 text-center text-sm font-medium text-[var(--dd-color-ink)]"
        >
          Example page – fictional creator
        </div>
      ) : null}

      <header className="border-b border-[var(--dd-color-border)] bg-[var(--dd-color-ink)] text-[var(--dd-color-paper)]">
        <div className="mx-auto flex w-full max-w-[var(--dd-content-max)] items-end gap-4 px-4 pb-8 pt-10 sm:gap-6 sm:px-6">
          <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-[var(--dd-radius-lg)] bg-[var(--dd-color-ink-soft)] sm:h-28 sm:w-28">
            {page.photoUrl ? (
              // Creator photo URLs may be SVG placeholders or remote; keep simple img.
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={page.photoUrl}
                alt=""
                className="h-full w-full object-cover"
              />
            ) : (
              <div
                aria-hidden
                className="flex h-full w-full items-center justify-center text-2xl font-bold text-[var(--dd-color-paper)]/70"
              >
                {page.displayName.slice(0, 1).toUpperCase()}
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1 pb-1">
            <h1 className="font-[family-name:var(--dd-font-display)] text-2xl font-bold tracking-tight sm:text-3xl">
              {page.displayName}
            </h1>
            <p className="mt-1 text-sm text-[var(--dd-color-paper)]/80">@{page.handle}</p>
            {page.niche ? (
              <p className="mt-2 text-sm text-[var(--dd-color-paper)]/75">{page.niche}</p>
            ) : null}
            {page.managedBy ? (
              <p className="mt-2 text-sm">
                {page.managedBy.websiteUrl ? (
                  <a
                    href={page.managedBy.websiteUrl}
                    className="underline-offset-2 hover:underline"
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    Managed by {page.managedBy.name}
                    <span aria-hidden> ›</span>
                  </a>
                ) : (
                  <span>Managed by {page.managedBy.name}</span>
                )}
              </p>
            ) : null}
            {page.locationLabel ? (
              <p className="mt-1 text-sm text-[var(--dd-color-paper)]/70">{page.locationLabel}</p>
            ) : null}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[var(--dd-content-max)] flex-1 px-4 py-8 pb-[calc(5.75rem+env(safe-area-inset-bottom,0px))] sm:px-6 sm:pb-10">
        {page.bio ? (
          <p className="max-w-2xl text-base leading-relaxed text-[var(--dd-color-ink-soft)]">
            {page.bio}
          </p>
        ) : null}

        {page.bookMeFor.length > 0 ? (
          <section className="mt-6" aria-labelledby="book-me-for-heading">
            <h2 id="book-me-for-heading" className="text-sm font-medium text-[var(--dd-color-muted)]">
              Book me for
            </h2>
            <ul className="mt-2 flex flex-wrap gap-2">
              {page.bookMeFor.map((tag) => (
                <li
                  key={tag}
                  className="rounded-[var(--dd-radius-sm)] border border-[var(--dd-color-border)] bg-[var(--dd-color-surface)] px-3 py-1 text-sm text-[var(--dd-color-ink)]"
                >
                  {tag}
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {page.stats.length > 0 ? (
          <section
            className="mt-8 rounded-[var(--dd-radius-md)] border border-[var(--dd-color-border)] bg-[var(--dd-color-surface)] p-4 shadow-[var(--dd-shadow-card)]"
            aria-labelledby="stats-heading"
          >
            <h2 id="stats-heading" className="text-sm font-semibold text-[var(--dd-color-ink)]">
              Stats
            </h2>
            <dl className="mt-3 divide-y divide-[var(--dd-color-border)]">
              {page.stats.map((stat) => (
                <div
                  key={stat.platform}
                  className="flex items-baseline justify-between gap-4 py-2 text-sm"
                  title={stat.updatedAtLabel ? `Updated ${stat.updatedAtLabel}` : undefined}
                >
                  <dt className="text-[var(--dd-color-ink-soft)]">{stat.platformLabel}</dt>
                  <dd
                    className={cn(
                      'font-medium tabular-nums',
                      stat.isNotVisible
                        ? 'text-[var(--dd-color-muted)]'
                        : 'text-[var(--dd-color-ink)]',
                    )}
                  >
                    {stat.profileUrl && !stat.isNotVisible ? (
                      <a
                        href={stat.profileUrl}
                        className="underline-offset-2 hover:underline"
                        rel="noopener noreferrer"
                        target="_blank"
                      >
                        {stat.displayValue}
                      </a>
                    ) : (
                      stat.displayValue
                    )}
                  </dd>
                </div>
              ))}
            </dl>
            {page.statsLastUpdatedLabel ? (
              <p className="mt-3 text-xs text-[var(--dd-color-muted)]">
                Last updated: {page.statsLastUpdatedLabel}
              </p>
            ) : null}
          </section>
        ) : null}

        {page.pastBrands.length > 0 ? (
          <section className="mt-8" aria-labelledby="past-brands-heading">
            <h2
              id="past-brands-heading"
              className="text-sm font-semibold text-[var(--dd-color-ink)]"
            >
              Past brands
            </h2>
            <ul className="mt-3 flex flex-wrap gap-3">
              {page.pastBrands.map((brand) => (
                <li key={brand.name}>
                  {brand.linkUrl ? (
                    <a
                      href={brand.linkUrl}
                      className="inline-flex items-center gap-2 rounded-[var(--dd-radius-sm)] border border-[var(--dd-color-border)] bg-[var(--dd-color-surface)] px-3 py-2 text-sm text-[var(--dd-color-ink)] underline-offset-2 hover:underline"
                      rel="noopener noreferrer"
                      target="_blank"
                    >
                      {brand.logoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={brand.logoUrl} alt="" className="h-6 w-6 object-contain" />
                      ) : null}
                      {brand.name}
                    </a>
                  ) : (
                    <span className="inline-flex items-center gap-2 rounded-[var(--dd-radius-sm)] border border-[var(--dd-color-border)] bg-[var(--dd-color-surface)] px-3 py-2 text-sm text-[var(--dd-color-ink)]">
                      {brand.logoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={brand.logoUrl} alt="" className="h-6 w-6 object-contain" />
                      ) : null}
                      {brand.name}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {page.packages.length > 0 ? (
          <section className="mt-8" aria-labelledby="packages-heading">
            <h2 id="packages-heading" className="text-sm font-semibold text-[var(--dd-color-ink)]">
              Packages
            </h2>
            <ul className="mt-3 space-y-3">
              {page.packages.map((pkg) => (
                <li
                  key={pkg.id}
                  className="rounded-[var(--dd-radius-md)] border border-[var(--dd-color-border)] bg-[var(--dd-color-surface)] p-4 shadow-[var(--dd-shadow-card)]"
                >
                  <h3 className="font-medium text-[var(--dd-color-ink)]">{pkg.title}</h3>
                  {pkg.description ? (
                    <p className="mt-1 text-sm text-[var(--dd-color-ink-soft)]">{pkg.description}</p>
                  ) : null}
                  <p className="mt-2 text-sm font-medium text-[var(--dd-color-accent)]">
                    {pkg.priceLabel}
                  </p>
                  {ctaDisabled ? (
                    <Button type="button" className="mt-3" disabled>
                      Select
                    </Button>
                  ) : (
                    <Link
                      href={briefHref(page.handle, pkg.id)}
                      className={cn(buttonVariants({ variant: 'outline' }), 'mt-3')}
                    >
                      Select
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {page.noGoLabels.length > 0 ? (
          <section className="mt-8" aria-labelledby="no-go-heading">
            <h2 id="no-go-heading" className="text-sm font-semibold text-[var(--dd-color-ink)]">
              We don&apos;t work with
            </h2>
            <ul className="mt-2 flex flex-wrap gap-2">
              {page.noGoLabels.map((label) => (
                <li
                  key={label}
                  className="rounded-[var(--dd-radius-sm)] bg-[var(--dd-color-ink)]/5 px-3 py-1 text-sm text-[var(--dd-color-ink-soft)]"
                >
                  {label}
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <div className="mt-10 hidden sm:block">
          {ctaDisabled ? (
            <Button type="button" size="lg" className="w-full max-w-md" disabled>
              {isDemo ? 'Send a brief (disabled)' : 'Send a brief'}
            </Button>
          ) : (
            <Link
              href={ctaHref}
              className={cn(buttonVariants({ size: 'lg' }), 'w-full max-w-md')}
            >
              Send a brief
            </Link>
          )}
          {isDemo ? (
            <p className="mt-2 max-w-md text-sm text-[var(--dd-color-muted)]">
              This is a private mockup. Briefs are not accepted.
            </p>
          ) : null}
        </div>
      </main>

      <div
        data-testid="mobile-sticky-brief-cta"
        className="fixed inset-x-0 bottom-0 z-20 border-t border-[var(--dd-color-border)] bg-[var(--dd-color-surface)]/95 px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom,0px))] backdrop-blur sm:hidden"
      >
        {ctaDisabled ? (
          <div>
            <Button type="button" size="lg" className="w-full" disabled>
              {isDemo ? 'Send a brief (disabled)' : 'Send a brief'}
            </Button>
            {isDemo ? (
              <p className="mt-2 text-center text-xs text-[var(--dd-color-muted)]">
                This is a private mockup. Briefs are not accepted.
              </p>
            ) : null}
          </div>
        ) : (
          <Link href={ctaHref} className={cn(buttonVariants({ size: 'lg' }), 'w-full')}>
            Send a brief
          </Link>
        )}
      </div>
    </div>
  );
}
