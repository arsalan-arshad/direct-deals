/**
 * Keyword match against creator no-go categories (docs/GATEKEEPER_SCREENING.md §4).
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

function haystackFromBrief(input: {
  brandName: string;
  brandWebsiteUrl: string;
  productUrl: string | null;
  message: string | null;
}): string {
  return [input.brandName, input.brandWebsiteUrl, input.productUrl ?? '', input.message ?? '']
    .join(' ')
    .toLowerCase();
}

/**
 * Case-insensitive keyword match. Empty keyword lists are ignored.
 * Matched categories returned by slug (stable).
 */
export function matchNoGoCategories(
  brief: {
    brandName: string;
    brandWebsiteUrl: string;
    productUrl: string | null;
    message: string | null;
  },
  categories: NoGoCategory[],
): NoGoMatchResult {
  const haystack = haystackFromBrief(brief);
  const matched: string[] = [];

  for (const cat of categories) {
    const keywords = cat.keywords.filter((k) => k.trim().length > 0);
    if (keywords.length === 0) continue;
    const hit = keywords.some((kw) => haystack.includes(kw.trim().toLowerCase()));
    if (hit) matched.push(cat.slug);
  }

  return matched.length > 0
    ? { result: 'fail', categories: matched }
    : { result: 'pass', categories: [] };
}
