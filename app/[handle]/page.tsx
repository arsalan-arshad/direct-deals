import type { Metadata } from 'next';
import { connection } from 'next/server';
import { notFound } from 'next/navigation';

import { PublicCreatorPage } from '@/components/creator-page/public-creator-page';
import { SchemaUnavailableNotice } from '@/components/creator-page/schema-unavailable';
import { getDb } from '@/src/db/client';
import { getPublicCreatorPageByHandle } from '@/src/modules/creators';

/** DB-backed page: allow blocking render under cacheComponents (Next.js 16). */
export const instant = false;

type PageProps = {
  params: Promise<{ handle: string }>;
};

async function loadPage(handle: string) {
  await connection();
  if (!process.env.DATABASE_URL) {
    notFound();
  }
  return getPublicCreatorPageByHandle(getDb(), handle);
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { handle } = await params;
  const result = await loadPage(handle);
  if (!result.ok) {
    return { title: 'Not found', robots: { index: false, follow: false } };
  }
  const page = result.page;

  const title = `${page.displayName} (@${page.handle})`;
  const description =
    page.bio?.trim() ||
    `Brand deals page for ${page.displayName}. Send a screened brief.`;

  // unlisted / fictional example → noindex (docs/API_ROUTES.md §2)
  const isExample = page.handle === 'alexsample';
  const robots =
    page.visibility === 'unlisted' || isExample
      ? { index: false, follow: false }
      : { index: true, follow: true };

  return {
    title,
    description,
    robots,
    openGraph: {
      title,
      description,
      // Keep generic product OG; do not invent creator share cards (ADR-015).
      url: `/@${page.handle}`,
    },
  };
}

export default async function CreatorPublicPage({ params }: PageProps) {
  const { handle } = await params;
  const result = await loadPage(handle);
  if (!result.ok) {
    if (result.code === 'unavailable') {
      return <SchemaUnavailableNotice />;
    }
    notFound();
  }

  const page = result.page;
  return (
    <PublicCreatorPage
      page={page}
      exampleBanner={page.handle === 'alexsample'}
    />
  );
}
