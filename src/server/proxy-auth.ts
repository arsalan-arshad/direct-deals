/**
 * Lightweight session probe for `proxy.ts` (Node runtime).
 * Keeps auth decisions before Cache Components stream a soft-200 shell.
 */
import { getDb } from '@/src/db/client';
import {
  resolveRolesForProductUser,
  type ResolvedRoles,
} from '@/src/modules/auth';
import { needsOnboarding } from '@/src/modules/onboarding';
import { auth, isAuthConfigured } from '@/src/server/auth';

export type ProxySession = {
  authUserId: string;
  productUserId: string | null;
  isPlatformAdmin: boolean;
  roles: ResolvedRoles | null;
};

export async function getProxySession(): Promise<ProxySession | null> {
  if (!isAuthConfigured()) return null;

  try {
    const session = await auth();
    const authUserId = session?.user?.id;
    if (!authUserId) return null;

    const productUserId = session.productUserId ?? null;
    let roles: ResolvedRoles | null = null;
    if (productUserId && process.env.DATABASE_URL) {
      try {
        roles = await resolveRolesForProductUser(getDb(), productUserId);
      } catch {
        roles = null;
      }
    }

    return {
      authUserId,
      productUserId,
      isPlatformAdmin: session.isPlatformAdmin === true || roles?.isPlatformAdmin === true,
      roles,
    };
  } catch {
    return null;
  }
}

export function proxyNeedsOnboarding(session: ProxySession): boolean {
  if (session.isPlatformAdmin) return false;
  return needsOnboarding(session.roles);
}
