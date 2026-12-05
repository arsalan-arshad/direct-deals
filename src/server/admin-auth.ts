/**
 * Platform-admin gate for privileged routes.
 * Accepts `Authorization: Bearer $ADMIN_TOKEN` and/or an Auth.js session with
 * product `users.is_platform_admin` (Phase 6).
 */
import { timingSafeEqual } from 'node:crypto';

import { getDb } from '@/src/db/client';
import { findProductUserByAuthUserId } from '@/src/modules/auth';
import { auth, isAuthConfigured } from '@/src/server/auth';
import { getEnv } from '@/src/server/env';

function safeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

export type AdminAuthResult =
  | { ok: true; productUserId: string | null; via: 'token' | 'session' }
  | { ok: false; code: 'unauthenticated' | 'forbidden'; message: string };

/**
 * Require a configured ADMIN_TOKEN bearer. Empty ADMIN_TOKEN → forbidden (fail closed).
 */
export function requireAdminToken(request: Request): AdminAuthResult {
  const { ADMIN_TOKEN } = getEnv();
  if (!ADMIN_TOKEN || ADMIN_TOKEN.length === 0) {
    return {
      ok: false,
      code: 'forbidden',
      message: 'Admin token is not configured.',
    };
  }

  const header = request.headers.get('authorization');
  if (!header || !header.toLowerCase().startsWith('bearer ')) {
    return {
      ok: false,
      code: 'unauthenticated',
      message: 'Authorization Bearer token required.',
    };
  }

  const presented = header.slice('bearer '.length).trim();
  if (!presented || !safeEqualString(presented, ADMIN_TOKEN)) {
    return {
      ok: false,
      code: 'unauthenticated',
      message: 'Invalid admin token.',
    };
  }

  return { ok: true, productUserId: null, via: 'token' };
}

/**
 * Platform admin via ADMIN_TOKEN **or** Auth.js session with is_platform_admin.
 */
export async function requirePlatformAdmin(request: Request): Promise<AdminAuthResult> {
  const tokenAuth = requireAdminToken(request);
  if (tokenAuth.ok) return tokenAuth;

  if (!isAuthConfigured()) {
    return tokenAuth;
  }

  const session = await auth();
  const authUserId = session?.user?.id;
  if (!authUserId) {
    // Prefer the more specific token failure when a bearer was attempted.
    const header = request.headers.get('authorization');
    if (header) return tokenAuth;
    return {
      ok: false,
      code: 'unauthenticated',
      message: 'Sign in as a platform admin or provide an admin token.',
    };
  }

  let productUserId = session.productUserId ?? null;
  let isAdmin = session.isPlatformAdmin === true;

  if (!isAdmin || !productUserId) {
    const product = await findProductUserByAuthUserId(getDb(), authUserId);
    if (product) {
      productUserId = product.id;
      isAdmin = product.isPlatformAdmin;
    }
  }

  if (!isAdmin) {
    return {
      ok: false,
      code: 'forbidden',
      message: 'Platform admin access required.',
    };
  }

  return { ok: true, productUserId, via: 'session' };
}
