/**
 * Optional invite-only sign-in gate (AUTH_INVITE_ONLY).
 * Open self sign-up is the default; set inviteOnly true for closed pilots.
 * Domain module: no Next.js imports.
 */
import { eq } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';

import type * as schema from '@/src/db/schema';
import { users } from '@/src/db/schema';

import { normaliseEmail } from './normalise-email';
import { isPlatformAdminEmail } from './platform-admins';

export type AuthDb = PostgresJsDatabase<typeof schema>;

export type CanSignInOptions = {
  inviteOnly: boolean;
  platformAdminEmails: ReadonlySet<string>;
};

/**
 * Whether this email may request / complete a magic-link sign-in.
 * When inviteOnly: must be an existing product user or a PLATFORM_ADMIN_EMAILS allowlist address.
 * When inviteOnly is false: any email may sign in (post-pilot; not used in MVP).
 */
export async function canEmailSignIn(
  db: AuthDb,
  email: string,
  options: CanSignInOptions,
): Promise<boolean> {
  const normalised = normaliseEmail(email);
  if (!normalised.includes('@')) return false;

  if (isPlatformAdminEmail(normalised, options.platformAdminEmails)) {
    return true;
  }

  // Always block disabled product users (open or invite-only).
  const existing = await db
    .select({ id: users.id, disabledAt: users.disabledAt })
    .from(users)
    .where(eq(users.email, normalised))
    .limit(1);
  const row = existing[0];
  if (row?.disabledAt) return false;

  if (!options.inviteOnly) {
    return true;
  }

  return Boolean(row);
}
