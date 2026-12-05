/**
 * Lightweight demo access check for the edge/proxy (hard 404 before streaming).
 * Domain module: no Next.js imports.
 */
import { and, eq } from 'drizzle-orm';

import { creators } from '@/src/db/schema';
import type { CreatorsDb } from '@/src/modules/creators/load-page-source';
import { normaliseHandle, validateHandle } from '@/src/modules/creators/handles';

import { demoTokenMatches } from './tokens';

/**
 * Returns true only when slug is a `demo_private` creator and the raw token matches.
 */
export async function isValidDemoAccess(
  db: CreatorsDb,
  slugRaw: string,
  rawToken: string | null | undefined,
): Promise<boolean> {
  if (!rawToken || rawToken.trim().length === 0) return false;

  const validated = validateHandle(slugRaw);
  if (!validated.ok) return false;
  const handle = normaliseHandle(validated.handle);

  const rows = await db
    .select({
      demoTokenHash: creators.demoTokenHash,
      visibility: creators.visibility,
    })
    .from(creators)
    .where(and(eq(creators.handle, handle), eq(creators.visibility, 'demo_private')))
    .limit(1);

  const row = rows[0];
  if (!row) return false;
  return demoTokenMatches(rawToken, row.demoTokenHash);
}
