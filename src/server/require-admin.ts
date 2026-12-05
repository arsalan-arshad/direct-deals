/**
 * Session gate for `/admin` pages and session-only admin APIs.
 * Non-admins get a hard 404 (no existence leak).
 */
import { notFound, redirect } from 'next/navigation';

import { getDb } from '@/src/db/client';
import {
  resolveRolesForProductUser,
  type ResolvedRoles,
} from '@/src/modules/auth';
import { auth, isAuthConfigured } from '@/src/server/auth';

export type AdminPageSession = {
  authUserId: string;
  email: string;
  productUserId: string;
  roles: ResolvedRoles;
};

/**
 * Require a platform-admin session for `/admin/**` pages.
 * Unauthenticated → login with next=. Non-admin → 404.
 */
export async function requireAdminPageSession(
  nextPath = '/admin',
): Promise<AdminPageSession> {
  if (!isAuthConfigured()) {
    redirect(`/login?error=Configuration&next=${encodeURIComponent(nextPath)}`);
  }

  const session = await auth();
  const authUserId = session?.user?.id;
  const email = session?.user?.email;
  if (!authUserId || !email) {
    redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  }

  const productUserId = session.productUserId ?? null;
  if (!productUserId) {
    notFound();
  }

  const roles = await resolveRolesForProductUser(getDb(), productUserId);
  if (!roles || !roles.isPlatformAdmin) {
    notFound();
  }

  return {
    authUserId,
    email,
    productUserId,
    roles,
  };
}
