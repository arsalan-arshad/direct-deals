/**
 * Session gate for `/admin` pages and session-only admin APIs.
 * Non-admins get a hard 404 (no existence leak).
 * Unauthenticated visitors see the Credentials form on `/admin` (not `/login`).
 */
import { notFound } from 'next/navigation';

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

export type AdminPageAccess =
  | { status: 'auth_not_configured' }
  | { status: 'unauthenticated' }
  | { status: 'forbidden' }
  | { status: 'ok'; session: AdminPageSession };

/**
 * Resolve platform-admin access without redirecting.
 * Used by `/admin` layout to show the Credentials form when unauthenticated.
 */
export async function getAdminPageAccess(): Promise<AdminPageAccess> {
  if (!isAuthConfigured()) {
    return { status: 'auth_not_configured' };
  }

  const session = await auth();
  const authUserId = session?.user?.id;
  const email = session?.user?.email;
  if (!authUserId || !email) {
    return { status: 'unauthenticated' };
  }

  const productUserId = session.productUserId ?? null;
  if (!productUserId) {
    return { status: 'forbidden' };
  }

  const roles = await resolveRolesForProductUser(getDb(), productUserId);
  if (!roles || !roles.isPlatformAdmin) {
    return { status: 'forbidden' };
  }

  return {
    status: 'ok',
    session: {
      authUserId,
      email,
      productUserId,
      roles,
    },
  };
}

/**
 * Require a platform-admin session for `/admin/**` page bodies.
 * Unauthenticated / auth-not-configured → `null` (layout shows Credentials form;
 * do not redirect to `/login`, and do not redirect to `/admin` or pages loop).
 * Non-admin → 404.
 */
export async function requireAdminPageSession(): Promise<AdminPageSession | null> {
  const access = await getAdminPageAccess();

  if (access.status === 'auth_not_configured' || access.status === 'unauthenticated') {
    return null;
  }

  if (access.status === 'forbidden') {
    notFound();
  }

  return access.session;
}
