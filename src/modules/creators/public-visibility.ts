/**
 * Lightweight public-route visibility check (no Next.js imports).
 */
import { eq } from 'drizzle-orm';

import { creators } from '@/src/db/schema';

import { normaliseHandle, validateHandle } from './handles';
import { isPubliclyRoutableVisibility } from './public-page';
import type { CreatorsDb } from './get-public-page';

export type PublicCreatorRouteGate = {
  /** live or unlisted */
  isPublic: boolean;
  briefsEnabled: boolean;
};

/**
 * Returns true when the handle exists and visibility is live or unlisted.
 * Invalid / unknown / draft / demo_private → false (public route should 404).
 */
export async function isPublicCreatorHandle(
  db: CreatorsDb,
  handleRaw: string,
): Promise<boolean> {
  const gate = await getPublicCreatorRouteGate(db, handleRaw);
  return gate.isPublic;
}

/**
 * Public-route gate for `/@handle` and `/@handle/brief` (proxy hard-404).
 * Invalid / unknown / draft / pending_review / demo_private → not public.
 */
export async function getPublicCreatorRouteGate(
  db: CreatorsDb,
  handleRaw: string,
): Promise<PublicCreatorRouteGate> {
  const validated = validateHandle(handleRaw);
  if (!validated.ok) return { isPublic: false, briefsEnabled: false };
  const handle = normaliseHandle(validated.handle);

  const rows = await db
    .select({
      visibility: creators.visibility,
      briefsEnabled: creators.briefsEnabled,
    })
    .from(creators)
    .where(eq(creators.handle, handle))
    .limit(1);

  const row = rows[0];
  if (!row || !isPubliclyRoutableVisibility(row.visibility)) {
    return { isPublic: false, briefsEnabled: false };
  }
  return { isPublic: true, briefsEnabled: row.briefsEnabled };
}
