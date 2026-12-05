/**
 * Link Auth.js `user.id` to product `users.auth_user_id` after magic-link verify.
 * Creates a product user for PLATFORM_ADMIN_EMAILS allowlist on first sign-in.
 * Domain module: no Next.js imports.
 */
import { eq } from 'drizzle-orm';

import { users } from '@/src/db/schema';

import type { AuthDb } from './invite';
import { normaliseEmail } from './normalise-email';
import { isPlatformAdminEmail } from './platform-admins';

export type LinkUserOptions = {
  inviteOnly: boolean;
  platformAdminEmails: ReadonlySet<string>;
};

export type LinkUserResult =
  | { ok: true; productUserId: string; created: boolean }
  | { ok: false; code: 'not_invited' | 'invalid_email' };

/**
 * Ensure a product `users` row exists and is linked to the Auth.js user id.
 */
export async function ensureProductUserLinked(
  db: AuthDb,
  input: { authUserId: string; email: string },
  options: LinkUserOptions,
): Promise<LinkUserResult> {
  const normalised = normaliseEmail(input.email);
  if (!normalised.includes('@')) {
    return { ok: false, code: 'invalid_email' };
  }

  const onAllowlist = isPlatformAdminEmail(normalised, options.platformAdminEmails);

  const existing = await db
    .select({
      id: users.id,
      isPlatformAdmin: users.isPlatformAdmin,
      authUserId: users.authUserId,
    })
    .from(users)
    .where(eq(users.email, normalised))
    .limit(1);

  const row = existing[0];

  if (!row) {
    if (options.inviteOnly && !onAllowlist) {
      return { ok: false, code: 'not_invited' };
    }
    const [created] = await db
      .insert(users)
      .values({
        email: normalised,
        authUserId: input.authUserId,
        isPlatformAdmin: onAllowlist,
      })
      .returning({ id: users.id });

    if (!created) {
      return { ok: false, code: 'not_invited' };
    }
    return { ok: true, productUserId: created.id, created: true };
  }

  await db
    .update(users)
    .set({
      authUserId: input.authUserId,
      isPlatformAdmin: row.isPlatformAdmin || onAllowlist,
      updatedAt: new Date(),
    })
    .where(eq(users.id, row.id));

  return { ok: true, productUserId: row.id, created: false };
}

export async function findProductUserByAuthUserId(
  db: AuthDb,
  authUserId: string,
): Promise<{ id: string; email: string; isPlatformAdmin: boolean } | null> {
  const rows = await db
    .select({
      id: users.id,
      email: users.email,
      isPlatformAdmin: users.isPlatformAdmin,
    })
    .from(users)
    .where(eq(users.authUserId, authUserId))
    .limit(1);
  return rows[0] ?? null;
}

export async function findProductUserByEmail(
  db: AuthDb,
  email: string,
): Promise<{ id: string; email: string; isPlatformAdmin: boolean } | null> {
  const normalised = normaliseEmail(email);
  const rows = await db
    .select({
      id: users.id,
      email: users.email,
      isPlatformAdmin: users.isPlatformAdmin,
    })
    .from(users)
    .where(eq(users.email, normalised))
    .limit(1);
  return rows[0] ?? null;
}
