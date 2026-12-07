/**
 * Where to send a signed-in user after /login (or Credentials success).
 */
import { needsOnboarding } from '@/src/modules/onboarding';
import type { ResolvedRoles } from '@/src/modules/auth';

/** Only same-origin relative paths; block protocol-relative and off-site. */
export function safeInternalNextPath(next: string | null | undefined): string | null {
  if (!next) return null;
  const trimmed = next.trim();
  if (!trimmed.startsWith('/')) return null;
  if (trimmed.startsWith('//')) return null;
  if (trimmed.includes('\\')) return null;
  return trimmed;
}

export function postLoginPath(input: {
  isPlatformAdmin: boolean;
  roles: ResolvedRoles | null;
  next?: string | null;
}): string {
  const next = safeInternalNextPath(input.next);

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
