import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { connection } from 'next/server';
import { notFound } from 'next/navigation';

import { PublicCreatorPage } from '@/components/creator-page/public-creator-page';
import { getDb } from '@/src/db/client';
import {
  DEMO_ROBOTS_DIRECTIVE,
  DEMO_TOKEN_COOKIE,
  getDemoPageBySlugAndToken,
} from '@/src/modules/demo';

/** DB-backed page: allow blocking render under cacheComponents (Next.js 16). */
export const instant = false;

type PageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ t?: string | string[] }>;
};

function rawTokenFromSearch(t: string | string[] | undefined): string | null {
  if (typeof t === 'string') return t;
  if (Array.isArray(t) && typeof t[0] === 'string') return t[0];
  return null;
}

async function resolveDemoToken(
  searchToken: string | null,
): Promise<string | null> {
  if (searchToken && searchToken.trim().length > 0) return searchToken;
  const jar = await cookies();
  return jar.get(DEMO_TOKEN_COOKIE)?.value ?? null;
}

async function loadDemo(slug: string, rawToken: string | null) {
  await connection();
  if (!process.env.DATABASE_URL) {
    notFound();
  }
  return getDemoPageBySlugAndToken(getDb(), slug, rawToken);
}

export async function generateMetadata({
  params,
  searchParams,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const sp = await searchParams;
  const token = await resolveDemoToken(rawTokenFromSearch(sp.t));
  const demo = await loadDemo(slug, token);
  if (!demo) notFound();

  return {
    title: `${demo.page.displayName} (mockup)`,
    description: 'Private unofficial mockup. Not for public indexing.',
    robots: DEMO_ROBOTS_DIRECTIVE,
    // Do not invent creator-specific share cards (ADR-015 / demo privacy).
    openGraph: {
      title: 'Direct Deals mockup',
      description: 'Private unofficial mockup.',
    },
  };
}

export default async function DemoCreatorPage({ params, searchParams }: PageProps) {
  const { slug } = await params;
  const sp = await searchParams;
  const token = await resolveDemoToken(rawTokenFromSearch(sp.t));
  const demo = await loadDemo(slug, token);
  if (!demo) notFound();

  return (
    <PublicCreatorPage
      page={demo.page}
      isDemo
      demoLabel={demo.demoLabel}
      demoBannerText={demo.bannerText}
    />
  );
}
