/**
 * Keyword match against creator no-go categories (docs/GATEKEEPER_SCREENING.md §4).
 * Word-boundary regex; by default matches brand name / website / product URL /
 * product category fields — NOT free-text message (avoids "campaign dates" false positives).
 */

export type NoGoCategory = {
  slug: string;
  label: string;
  keywords: string[];
};

export type NoGoMatchResult = {
  result: 'pass' | 'fail';
  categories: string[];
};

export type NoGoMatchOptions = {
  /** When true, also scan the free-text message (default false). */
  includeMessage?: boolean;
};

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Build a word-boundary aware matcher. Hyphen/underscore treated as word chars
 * so "non-alcoholic" does not match keyword "alcohol" mid-token incorrectly,
 * while "beer festival" still matches "beer".
 */
export function keywordMatches(haystack: string, keyword: string): boolean {
  const kw = keyword.trim().toLowerCase();
  if (!kw) return false;
  const pattern = new RegExp(
    `(^|[^a-z0-9])${escapeRegExp(kw)}([^a-z0-9]|$)`,
    'i',
  );
  return pattern.test(haystack);
}

function haystackFromBrief(
  input: {
    brandName: string;
    brandWebsiteUrl: string;
    productUrl: string | null;
    /** Optional product category label when present on the brief. */
    productCategory?: string | null;
    message: string | null;
  },
  includeMessage: boolean,
): string {
  const parts = [
    input.brandName,
    input.brandWebsiteUrl,
    input.productUrl ?? '',
    input.productCategory ?? '',
  ];
  if (includeMessage) {
    parts.push(input.message ?? '');
  }
  return parts.join(' ').toLowerCase();
}

/**
 * Case-insensitive word-boundary keyword match. Empty keyword lists are ignored.
 * Matched categories returned by slug (stable).
 */
export function matchNoGoCategories(
  brief: {
    brandName: string;
    brandWebsiteUrl: string;
    productUrl: string | null;
    productCategory?: string | null;
    message: string | null;
  },
  categories: NoGoCategory[],
  options: NoGoMatchOptions = {},
): NoGoMatchResult {
  const includeMessage = options.includeMessage === true;
  const haystack = haystackFromBrief(brief, includeMessage);
  const matched: string[] = [];

  for (const cat of categories) {
    const keywords = cat.keywords.filter((k) => k.trim().length > 0);
    if (keywords.length === 0) continue;
    const hit = keywords.some((kw) => keywordMatches(haystack, kw));
    if (hit) matched.push(cat.slug);
  }

  return matched.length > 0
    ? { result: 'fail', categories: matched }
    : { result: 'pass', categories: [] };
}
