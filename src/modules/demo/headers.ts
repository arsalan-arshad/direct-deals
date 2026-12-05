/**
 * Response / robots headers for demo pages (docs/DEMO_PAGES.md §2).
 * Pure constants — applied by proxy and page metadata.
 */

export const DEMO_ROBOTS_DIRECTIVE = 'noindex, nofollow, noarchive' as const;

export const DEMO_CACHE_CONTROL = 'private, no-store' as const;

/** Headers every `/demo/*` response must carry. */
export function demoResponseHeaders(): Record<string, string> {
  return {
    'X-Robots-Tag': DEMO_ROBOTS_DIRECTIVE,
    'Cache-Control': DEMO_CACHE_CONTROL,
  };
}
