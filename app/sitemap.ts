import type { MetadataRoute } from 'next';

/**
 * Sitemap excludes demo pages (docs/DEMO_PAGES.md §2).
 * Public creator handles are added when we have a safe live listing query;
 * MVP ships marketing home only so demos never appear here.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = (process.env.NEXT_PUBLIC_APP_URL ?? 'https://deals.arsalandev.studio').replace(
    /\/$/,
    '',
  );
  return [
    {
      url: siteUrl,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 1,
    },
  ];
}
