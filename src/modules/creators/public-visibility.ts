/**
 * Lightweight public-route visibility check (no Next.js imports).
 */
import { eq } from 'drizzle-orm';

import { creators } from '@/src/db/schema';

import { normaliseHandle, validateHandle } from './handles';
import { isPubliclyRoutableVisibility } from './public-page';
import type { CreatorsDb } from './get-public-page';

/**
 * Returns true when the handle exists and visibility is live or unlisted.
 * Invalid / unknown / draft / demo_private → false (public route should 404).
 */
export async function isPublicCreatorHandle(
  db: CreatorsDb,
  handleRaw: string,
): Promise<boolean> {
  const validated = validateHandle(handleRaw);
  if (!validated.ok) return false;
  const handle = normaliseHandle(validated.handle);

  const rows = await db
    .select({ visibility: creators.visibility })
    .from(creators)
    .where(eq(creators.handle, handle))
    .limit(1);

  const row = rows[0];
  if (!row) return false;
  return isPubliclyRoutableVisibility(row.visibility);
}
