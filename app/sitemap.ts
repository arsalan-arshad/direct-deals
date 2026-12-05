import type { MetadataRoute } from 'next';
import { eq } from 'drizzle-orm';

import { getDb } from '@/src/db/client';
import { creators } from '@/src/db/schema';

/** Fictional example page — never listed in the sitemap. */
const EXAMPLE_HANDLES = new Set(['alexsample']);

/**
 * Sitemap: marketing home + approved public (`live`) creators only.
 * Never pending_review / draft / demo / unlisted / example handles.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = (process.env.NEXT_PUBLIC_APP_URL ?? 'https://deals.arsalandev.studio').replace(
    /\/$/,
    '',
  );

  const entries: MetadataRoute.Sitemap = [
    {
      url: siteUrl,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 1,
    },
    {
      url: `${siteUrl}/privacy`,
      lastModified: new Date(),
      changeFrequency: 'yearly',
      priority: 0.3,
    },
    {
      url: `${siteUrl}/terms`,
      lastModified: new Date(),
      changeFrequency: 'yearly',
      priority: 0.3,
    },
  ];

  if (!process.env.DATABASE_URL) {
    return entries;
  }

  try {
    const rows = await getDb()
      .select({
        handle: creators.handle,
        updatedAt: creators.updatedAt,
      })
      .from(creators)
      .where(eq(creators.visibility, 'live'));

    for (const row of rows) {
      if (EXAMPLE_HANDLES.has(row.handle)) continue;
      entries.push({
        url: `${siteUrl}/@${row.handle}`,
        lastModified: row.updatedAt,
        changeFrequency: 'weekly',
        priority: 0.7,
      });
    }
  } catch {
    // Fail soft: marketing URLs only.
  }

  return entries;
}
