/**
 * Internal note on a brief (creator/agency only). Domain module: no Next.js.
 */
import { eq } from 'drizzle-orm';

import { briefs } from '@/src/db/schema';
import type { ResolvedRoles } from '@/src/modules/auth/roles';
import type { CreatorsDb } from '@/src/modules/creators/load-page-source';

import type { BriefNoteInput } from './dashboard-schema';
import { canViewCreatorBriefs } from './permissions';

export type UpdateBriefNoteResult =
  | { ok: true }
  | { ok: false; code: 'not_found' | 'forbidden' };

export async function updateBriefInternalNote(input: {
  db: CreatorsDb;
  roles: ResolvedRoles;
  briefId: string;
  note: BriefNoteInput;
}): Promise<UpdateBriefNoteResult> {
  const { db, roles, briefId, note } = input;

  const rows = await db
    .select({ id: briefs.id, creatorId: briefs.creatorId })
    .from(briefs)
    .where(eq(briefs.id, briefId))
    .limit(1);

  const brief = rows[0];
  if (!brief) return { ok: false, code: 'not_found' };
  if (!canViewCreatorBriefs(roles, brief.creatorId)) {
    return { ok: false, code: 'forbidden' };
  }

  await db
    .update(briefs)
    .set({
      internalNote: note.internalNote.trim() || null,
      updatedAt: new Date(),
    })
    .where(eq(briefs.id, briefId));

  return { ok: true };
}
