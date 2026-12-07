/**
 * Ensure a fictional product user exists with no creators / agency memberships
 * so magic-link → /onboarding E2E works under AUTH_INVITE_ONLY.
 */
import { randomUUID } from 'node:crypto';

import { eq } from 'drizzle-orm';

import { getDb } from '../../src/db/client';
import { users } from '../../src/db/schema';

export const ONBOARDING_E2E_EMAIL_PREFIX = 'onboard+';
export const ONBOARDING_E2E_EMAIL_DOMAIN = 'example.com';

export function freshOnboardingEmail(): string {
  return `${ONBOARDING_E2E_EMAIL_PREFIX}${randomUUID().slice(0, 8)}@${ONBOARDING_E2E_EMAIL_DOMAIN}`;
}

export async function ensureOnboardingProductUser(
  email: string = freshOnboardingEmail(),
): Promise<string | null> {
  if (!process.env.DATABASE_URL) return null;

  const normalised = email.trim().toLowerCase();
  const db = getDb();
  const existing = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, normalised))
    .limit(1);

  if (!existing[0]) {
    await db.insert(users).values({
      email: normalised,
      name: 'Onboard Example',
      isPlatformAdmin: false,
    });
  }
  return normalised;
}
