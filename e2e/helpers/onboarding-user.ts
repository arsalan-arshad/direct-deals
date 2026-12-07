/**
 * Ensure a fictional product user exists with no creators / agency memberships
 * so magic-link → /onboarding E2E works under AUTH_INVITE_ONLY.
 */
import { eq } from 'drizzle-orm';

import { getDb } from '../../src/db/client';
import { users } from '../../src/db/schema';

export const ONBOARDING_E2E_EMAIL = 'onboard@example.com';

export async function ensureOnboardingProductUser(): Promise<boolean> {
  if (!process.env.DATABASE_URL) return false;

  const db = getDb();
  const existing = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, ONBOARDING_E2E_EMAIL))
    .limit(1);

  if (existing[0]) return true;

  await db.insert(users).values({
    email: ONBOARDING_E2E_EMAIL,
    name: 'Onboard Example',
    isPlatformAdmin: false,
  });
  return true;
}
