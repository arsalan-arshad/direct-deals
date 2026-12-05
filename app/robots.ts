import type { MetadataRoute } from 'next';

/**
 * Disallow crawl of private demo links (docs/DEMO_PAGES.md §2).
 */
export default function robots(): MetadataRoute.Robots {
  const siteUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'https://deals.arsalandev.studio';
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/demo/', '/dashboard/', '/admin/', '/onboarding/', '/api/', '/login', '/verify'],
    },
    sitemap: `${siteUrl.replace(/\/$/, '')}/sitemap.xml`,
  };
}
