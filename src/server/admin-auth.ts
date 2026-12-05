/**
 * Platform-admin gate for routes that exist before Auth.js (Phase 6).
 * Accepts `Authorization: Bearer $ADMIN_TOKEN` when ADMIN_TOKEN is configured.
 */
import { timingSafeEqual } from 'node:crypto';

import { getEnv } from '@/src/server/env';

function safeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

export type AdminAuthResult =
  | { ok: true }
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

  return { ok: true };
}
