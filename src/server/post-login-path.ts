/**
 * Where to send a signed-in user after /login (or Credentials success).
 */
import { needsOnboarding } from '@/src/modules/onboarding';
import type { ResolvedRoles } from '@/src/modules/auth';

/**
 * Only same-origin relative paths that start with `/`.
 * Rejects `//`, `/\\`, encoded slash/backslash variants (`%2F%2F`, `%5C`),
 * and absolute / scheme URLs. Shared by proxy, login actions, and Auth.js.
 */
export function safeNext(next: string | null | undefined): string | null {
  if (next == null) return null;
  const trimmed = next.trim();
  if (!trimmed) return null;

  // Absolute URLs / schemes (https:, javascript:, etc.)
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) return null;
  if (!trimmed.startsWith('/')) return null;
  // Protocol-relative or backslash tricks before decode
  if (trimmed.startsWith('//')) return null;
  if (trimmed.startsWith('/\\') || trimmed.includes('\\')) return null;
  if (/%2f%2f/i.test(trimmed) || /%5c/i.test(trimmed)) return null;

  let decoded = trimmed;
  try {
    for (let i = 0; i < 3; i++) {
      const once = decodeURIComponent(decoded);
      if (once === decoded) break;
      decoded = once;
    }
  } catch {
    return null;
  }

  if (!decoded.startsWith('/') || decoded.startsWith('//')) return null;
  if (decoded.startsWith('/\\') || decoded.includes('\\')) return null;

  return decoded;
}

/** @deprecated Prefer {@link safeNext}. Kept for existing call sites. */
export const safeInternalNextPath = safeNext;

export function postLoginPath(input: {
  isPlatformAdmin: boolean;
  roles: ResolvedRoles | null;
  next?: string | null;
}): string {
  const next = safeNext(input.next);

  if (input.isPlatformAdmin) {
    if (next?.startsWith('/admin')) return next;
    if (next && next !== '/login' && next !== '/verify') return next;
    return '/admin';
  }

  if (needsOnboarding(input.roles)) {
    return '/onboarding';
  }

  if (next && next !== '/login' && next !== '/verify') return next;
  return '/dashboard';
}
