/**
 * Token-gated demo/mockup page loader (docs/DEMO_PAGES.md).
 * Domain module: no Next.js imports.
 */
import {
  buildDemoCreatorPageView,
  type PublicCreatorPageView,
} from '@/src/modules/creators/public-page';
import {
  loadCreatorPageSourceByHandle,
  type CreatorsDb,
} from '@/src/modules/creators/load-page-source';

import { buildDemoBannerText } from './banner';
import { demoTokenMatches } from './tokens';

export type DemoPageResult = {
  page: PublicCreatorPageView;
  demoLabel: string;
  bannerText: string;
};

/**
 * Resolve a demo page by slug (handle) + raw token.
 * Missing/invalid token, wrong visibility, or unknown slug → null (caller 404s).
 * Never distinguishes "exists but wrong token" from "missing" at the HTTP layer.
 */
export async function getDemoPageBySlugAndToken(
  db: CreatorsDb,
  slugRaw: string,
  rawToken: string | null | undefined,
): Promise<DemoPageResult | null> {
  if (!rawToken || rawToken.trim().length === 0) return null;

  const loaded = await loadCreatorPageSourceByHandle(db, slugRaw);
  if (!loaded.ok) return null;
  const source = loaded.data;
  if (source.visibility !== 'demo_private') return null;
  if (!demoTokenMatches(rawToken, source.demoTokenHash)) return null;

  const page = buildDemoCreatorPageView(source);
  if (!page) return null;

  const agencyName = page.managedBy?.name ?? null;
  const demoLabel = source.demoLabel?.trim() || 'Unofficial mockup';

  return {
    page,
    demoLabel,
    bannerText: buildDemoBannerText(page.displayName, agencyName),
  };
}
