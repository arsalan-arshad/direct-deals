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

export type GetPublicCreatorPageResult =
  | { ok: true; page: PublicCreatorPageView }
  | { ok: false; code: 'not_found' | 'unavailable' };

/**
 * Returns the public page view for a live/unlisted creator, or a result code
 * (unknown handle, invalid handle, draft, demo_private, or schema unavailable).
 */
export async function getPublicCreatorPageByHandle(
  db: CreatorsDb,
  handleRaw: string,
): Promise<GetPublicCreatorPageResult> {
  const source = await loadCreatorPageSourceByHandle(db, handleRaw);
  if (!source.ok) return source;
  const page = buildPublicCreatorPageView(source.data);
  if (!page) return { ok: false, code: 'not_found' };
  return { ok: true, page };
}
