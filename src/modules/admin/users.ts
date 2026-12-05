/**
 * Admin users & agencies listing / role / disable.
 * Domain module: no Next.js imports.
 */
import { desc, eq, ilike, or } from 'drizzle-orm';
import { z } from 'zod';

import {
  agencies,
  agencyMembers,
  auditEvents,
  users,
} from '@/src/db/schema';

import type { AdminDb } from './overview';

export type AdminUserListItem = {
  id: string;
  email: string;
  name: string | null;
  isPlatformAdmin: boolean;
  disabledAt: Date | null;
  createdAt: Date;
};

export type AdminAgencyListItem = {
  id: string;
  name: string;
  slug: string;
  websiteUrl: string | null;
  memberCount: number;
  createdAt: Date;
};

export async function listAdminUsers(
  db: AdminDb,
  query: { q?: string; limit?: number },
): Promise<AdminUserListItem[]> {
  const limit = Math.min(query.limit ?? 50, 200);
  const filters = [];
  if (query.q?.trim()) {
    const term = `%${query.q.trim()}%`;
    filters.push(or(ilike(users.email, term), ilike(users.name, term)));
  }

  return db
    .select({
      id: users.id,
      email: users.email,
      name: users.name,
      isPlatformAdmin: users.isPlatformAdmin,
      disabledAt: users.disabledAt,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(filters[0])
    .orderBy(desc(users.createdAt))
    .limit(limit);
}

export async function listAdminAgencies(
  db: AdminDb,
  query: { q?: string; limit?: number },
): Promise<AdminAgencyListItem[]> {
  const limit = Math.min(query.limit ?? 50, 200);
  const filters = [];
  if (query.q?.trim()) {
    const term = `%${query.q.trim()}%`;
    filters.push(or(ilike(agencies.name, term), ilike(agencies.slug, term)));
  }

  const rows = await db
    .select({
      id: agencies.id,
      name: agencies.name,
      slug: agencies.slug,
      websiteUrl: agencies.websiteUrl,
      createdAt: agencies.createdAt,
    })
    .from(agencies)
    .where(filters[0])
    .orderBy(desc(agencies.createdAt))
    .limit(limit);

  const result: AdminAgencyListItem[] = [];
  for (const row of rows) {
    const members = await db
      .select({ userId: agencyMembers.userId })
      .from(agencyMembers)
      .where(eq(agencyMembers.agencyId, row.id));
    result.push({ ...row, memberCount: members.length });
  }
  return result;
}

export const adminUserPatchSchema = z
  .object({
    isPlatformAdmin: z.boolean().optional(),
    disabled: z.boolean().optional(),
  })
  .refine((v) => v.isPlatformAdmin !== undefined || v.disabled !== undefined, {
    message: 'At least one field required',
  });

export type AdminUserPatch = z.infer<typeof adminUserPatchSchema>;

export type PatchAdminUserResult =
  | { ok: true }
  | { ok: false; code: 'not_found' | 'forbidden'; message: string };

export async function patchAdminUser(input: {
  db: AdminDb;
  userId: string;
  actorUserId: string | null;
  patch: AdminUserPatch;
}): Promise<PatchAdminUserResult> {
  const { db, userId, actorUserId, patch } = input;

  const existing = await db
    .select({ id: users.id, isPlatformAdmin: users.isPlatformAdmin })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (!existing[0]) {
    return { ok: false, code: 'not_found', message: 'User not found.' };
  }

  // Prevent an admin from disabling/demoting themselves via this path accidentally.
  if (actorUserId && actorUserId === userId && patch.disabled === true) {
    return {
      ok: false,
      code: 'forbidden',
      message: 'You cannot disable your own account.',
    };
  }

  const now = new Date();
  await db
    .update(users)
    .set({
      ...(patch.isPlatformAdmin !== undefined
        ? { isPlatformAdmin: patch.isPlatformAdmin }
        : {}),
      ...(patch.disabled === true
        ? { disabledAt: now }
        : patch.disabled === false
          ? { disabledAt: null }
          : {}),
      updatedAt: now,
    })
    .where(eq(users.id, userId));

  await db.insert(auditEvents).values({
    entityType: 'user',
    entityId: userId,
    action: 'admin_user_patch',
    actorType: actorUserId ? 'user' : 'system',
    actorUserId,
    metadata: {
      isPlatformAdmin: patch.isPlatformAdmin ?? null,
      disabled: patch.disabled ?? null,
    },
  });

  return { ok: true };
}
