/**
 * Session helpers for dashboard and admin routes.
 */
import { redirect } from 'next/navigation';

import { getDb } from '@/src/db/client';
import {
  resolveRolesForProductUser,
  type ResolvedRoles,
} from '@/src/modules/auth';
import { auth, isAuthConfigured } from '@/src/server/auth';

export type DashboardSession = {
  authUserId: string;
  email: string;
  productUserId: string | null;
  isPlatformAdmin: boolean;
  roles: ResolvedRoles | null;
};

export type DashboardApiSession = {
  authUserId: string;
  email: string;
  productUserId: string;
  isPlatformAdmin: boolean;
  roles: ResolvedRoles;
};

/**
 * Require a signed-in session for `/dashboard/**` and `/onboarding`.
 * Prefer the proxy.ts gate for real HTTP 307s; this is the in-page fallback.
 * Pass the current path as `nextPath` (e.g. `/onboarding`) so login returns there.
 */
export async function requireDashboardSession(
  nextPath = '/dashboard',
): Promise<DashboardSession> {
  if (!isAuthConfigured()) {
    redirect(
      `/login?error=Configuration&next=${encodeURIComponent(nextPath)}`,
    );
  }

  const session = await auth();
  const authUserId = session?.user?.id;
  const email = session?.user?.email;

  if (!authUserId || !email) {
    redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  }

  let roles: ResolvedRoles | null = null;
  const productUserId = session.productUserId ?? null;

  if (productUserId) {
    roles = await resolveRolesForProductUser(getDb(), productUserId);
  }

  return {
    authUserId,
    email,
    productUserId,
    isPlatformAdmin: session.isPlatformAdmin ?? roles?.isPlatformAdmin ?? false,
    roles,
  };
}

/**
 * API variant: returns null when unauthenticated / missing product roles
 * so route handlers can respond with JSON errors.
 */
export async function requireDashboardApiSession(): Promise<
  DashboardApiSession | { error: 'unauthenticated' | 'forbidden' }
> {
  if (!isAuthConfigured()) {
    return { error: 'unauthenticated' };
  }

  const session = await auth();
  const authUserId = session?.user?.id;
  const email = session?.user?.email;
  if (!authUserId || !email) {
    return { error: 'unauthenticated' };
  }

  const productUserId = session.productUserId ?? null;
  if (!productUserId) {
    return { error: 'forbidden' };
  }

  const roles = await resolveRolesForProductUser(getDb(), productUserId);
  if (!roles) {
    return { error: 'forbidden' };
  }

  return {
    authUserId,
    email,
    productUserId,
    isPlatformAdmin: session.isPlatformAdmin ?? roles.isPlatformAdmin,
    roles,
  };
}
