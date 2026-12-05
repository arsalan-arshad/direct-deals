/**
 * Load a publicly routable creator page by handle.
 * Domain module: no Next.js imports. Callers pass a Drizzle db instance.
 */
import {
  buildPublicCreatorPageView,
  type PublicCreatorPageView,
} from './public-page';
import {
  loadCreatorPageSourceByHandle,
  type CreatorsDb,
} from './load-page-source';

export type { CreatorsDb } from './load-page-source';

/**
 * Returns the public page view for a live/unlisted creator, or null
 * (unknown handle, invalid handle, draft, or demo_private).
 */
export async function getPublicCreatorPageByHandle(
  db: CreatorsDb,
  handleRaw: string,
): Promise<PublicCreatorPageView | null> {
  const source = await loadCreatorPageSourceByHandle(db, handleRaw);
  if (!source) return null;
  return buildPublicCreatorPageView(source);
}
