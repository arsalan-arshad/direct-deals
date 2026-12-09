/**
 * Public creator page domain helpers (no Next.js imports).
 * Visibility and display rules match docs/SCREENS.md S2 and docs/DATA_MODEL.md §3.4–3.9, §4.
 */

export const PUBLIC_PAGE_VISIBILITIES = ['live', 'unlisted'] as const;

export type PublicPageVisibility = (typeof PUBLIC_PAGE_VISIBILITIES)[number];

export type PlatformId =
  | 'instagram'
  | 'tiktok'
  | 'youtube'
  | 'facebook'
  | 'x'
  | 'other';

export type PackageDisplayMode = 'starting_from' | 'request_quote';

const PLATFORM_LABELS: Record<PlatformId, string> = {
  instagram: 'Instagram',
  tiktok: 'TikTok',
  youtube: 'YouTube',
  facebook: 'Facebook',
  x: 'X',
  other: 'Other',
};

const PLATFORM_ORDER: PlatformId[] = [
  'instagram',
  'tiktok',
  'youtube',
  'facebook',
  'x',
  'other',
];

export function isPublicPageVisibility(value: string): value is PublicPageVisibility {
  return (PUBLIC_PAGE_VISIBILITIES as readonly string[]).includes(value);
}

/** Public route serves only live/unlisted. Draft and demo_private are not public. */
export function isPubliclyRoutableVisibility(
  visibility: string,
): visibility is PublicPageVisibility {
  return isPublicPageVisibility(visibility);
}

export function platformLabel(platform: PlatformId): string {
  return PLATFORM_LABELS[platform];
}

/**
 * Stats with no confirmed / visible value render "Not visible", never 0 or a guess.
 * DATA_MODEL: if is_visible is false OR follower_count is null → "Not visible".
 */
export function formatFollowerDisplay(
  followerCount: number | null | undefined,
  isVisible: boolean,
  locale = 'en',
): { text: string; isNotVisible: boolean } {
  if (!isVisible || followerCount === null || followerCount === undefined) {
    return { text: 'Not visible', isNotVisible: true };
  }
  return {
    text: new Intl.NumberFormat(locale).format(followerCount),
    isNotVisible: false,
  };
}

export function formatPackagePriceLabel(
  displayMode: PackageDisplayMode,
  startingFromLabel: string | null | undefined,
): string {
  if (displayMode === 'starting_from') {
    const label = startingFromLabel?.trim();
    if (label) return `Starting from ${label}`;
    return 'Starting from —';
  }
  return 'Request a quote';
}

/** Most recent stat_updated_at across platforms (SCREENS S2). */
export function pickStatsLastUpdatedAt(
  dates: Array<Date | string | null | undefined>,
): Date | null {
  let latest: Date | null = null;
  for (const raw of dates) {
    if (!raw) continue;
    const d = raw instanceof Date ? raw : new Date(raw);
    if (Number.isNaN(d.getTime())) continue;
    if (!latest || d.getTime() > latest.getTime()) latest = d;
  }
  return latest;
}

/** Display date like "2 Dec 2026" (docs time style). */
export function formatDisplayDate(date: Date, locale = 'en-GB'): string {
  return new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

export function sortPlatforms<T extends { platform: PlatformId }>(rows: T[]): T[] {
  const order = new Map(PLATFORM_ORDER.map((p, i) => [p, i]));
  return [...rows].sort(
    (a, b) => (order.get(a.platform) ?? 99) - (order.get(b.platform) ?? 99),
  );
}

export type PublicStatView = {
  platform: PlatformId;
  platformLabel: string;
  displayValue: string;
  isNotVisible: boolean;
  profileUrl: string | null;
  /** Per-platform date for hover/tap title. */
  updatedAtLabel: string | null;
};

export type PublicPackageView = {
  id: string;
  title: string;
  description: string | null;
  priceLabel: string;
};

export type PublicPastBrandView = {
  name: string;
  logoUrl: string | null;
  linkUrl: string | null;
};

export type PublicManagedByView = {
  name: string;
  websiteUrl: string | null;
};

/** Visibility values a rendered creator page view may carry (public or demo). */
export type CreatorPageViewVisibility = PublicPageVisibility | 'demo_private';

export type PublicCreatorPageView = {
  id: string;
  handle: string;
  displayName: string;
  photoUrl: string | null;
  bio: string | null;
  niche: string | null;
  bookMeFor: string[];
  locationLabel: string | null;
  /** ISO 4217 page currency for brief budget bands. */
  currency: string;
  visibility: CreatorPageViewVisibility;
  briefsEnabled: boolean;
  managedBy: PublicManagedByView | null;
  stats: PublicStatView[];
  statsLastUpdatedLabel: string | null;
  pastBrands: PublicPastBrandView[];
  packages: PublicPackageView[];
  noGoLabels: string[];
};

export type PublicCreatorPageSource = {
  id: string;
  handle: string;
  displayName: string;
  photoUrl: string | null;
  bio: string | null;
  niche?: string | null;
  bookMeFor: string[] | null;
  locationLabel: string | null;
  currency?: string | null;
  visibility: string;
  briefsEnabled: boolean;
  managedBy: PublicManagedByView | null;
  stats: Array<{
    platform: PlatformId;
    followerCount: number | null;
    isVisible: boolean;
    profileUrl: string | null;
    statUpdatedAt: Date | string | null;
  }>;
  pastBrands: Array<{
    name: string;
    logoUrl: string | null;
    linkUrl: string | null;
    sortOrder: number;
  }>;
  packages: Array<{
    id: string;
    title: string;
    description: string | null;
    displayMode: PackageDisplayMode;
    startingFromLabel: string | null;
    isActive: boolean;
    sortOrder: number;
  }>;
  noGoLabels: string[];
};

/**
 * Map DB-shaped source into a page view (no visibility gate).
 * Used by public and demo loaders after they enforce their own rules.
 */
export function mapCreatorPageView(
  source: PublicCreatorPageSource,
  visibility: CreatorPageViewVisibility,
  locale = 'en',
): PublicCreatorPageView {
  const orderedStats = sortPlatforms(source.stats);
  const stats: PublicStatView[] = orderedStats.map((s) => {
    const display = formatFollowerDisplay(s.followerCount, s.isVisible, locale);
    const updated =
      s.statUpdatedAt instanceof Date
        ? s.statUpdatedAt
        : s.statUpdatedAt
          ? new Date(s.statUpdatedAt)
          : null;
    return {
      platform: s.platform,
      platformLabel: platformLabel(s.platform),
      displayValue: display.text,
      isNotVisible: display.isNotVisible,
      profileUrl: s.profileUrl,
      updatedAtLabel:
        updated && !Number.isNaN(updated.getTime())
          ? formatDisplayDate(updated)
          : null,
    };
  });

  const lastUpdated = pickStatsLastUpdatedAt(source.stats.map((s) => s.statUpdatedAt));

  const packages = source.packages
    .filter((p) => p.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((p) => ({
      id: p.id,
      title: p.title,
      description: p.description,
      priceLabel: formatPackagePriceLabel(p.displayMode, p.startingFromLabel),
    }));

  const pastBrands = [...source.pastBrands]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((b) => ({
      name: b.name,
      logoUrl: b.logoUrl,
      linkUrl: b.linkUrl,
    }));

  const currencyRaw = source.currency?.trim().toUpperCase();
  const currency =
    currencyRaw && /^[A-Z]{3}$/.test(currencyRaw) ? currencyRaw : 'AUD';

  return {
    id: source.id,
    handle: source.handle,
    displayName: source.displayName,
    photoUrl: source.photoUrl,
    bio: source.bio,
    niche: source.niche?.trim() ? source.niche.trim() : null,
    bookMeFor: source.bookMeFor ?? [],
    locationLabel: source.locationLabel,
    currency,
    visibility,
    briefsEnabled: source.briefsEnabled,
    managedBy: source.managedBy,
    stats,
    statsLastUpdatedLabel: lastUpdated ? formatDisplayDate(lastUpdated) : null,
    pastBrands,
    packages,
    noGoLabels: source.noGoLabels.filter((l) => l.trim().length > 0),
  };
}

/**
 * Map DB-shaped source into a public page view.
 * Returns null when visibility is not publicly routable (caller should 404).
 */
export function buildPublicCreatorPageView(
  source: PublicCreatorPageSource,
  locale = 'en',
): PublicCreatorPageView | null {
  if (!isPubliclyRoutableVisibility(source.visibility)) return null;
  return mapCreatorPageView(source, source.visibility, locale);
}

/**
 * Map DB-shaped source into a demo page view.
 * Returns null when visibility is not `demo_private`.
 */
export function buildDemoCreatorPageView(
  source: PublicCreatorPageSource,
  locale = 'en',
): PublicCreatorPageView | null {
  if (source.visibility !== 'demo_private') return null;
  return mapCreatorPageView(source, 'demo_private', locale);
}
