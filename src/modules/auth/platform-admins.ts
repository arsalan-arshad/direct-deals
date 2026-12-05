/**
 * Parse PLATFORM_ADMIN_EMAILS (comma-separated) into a normalised set.
 * Domain module: no Next.js imports.
 */
import { normaliseEmail } from './normalise-email';

export function parsePlatformAdminEmails(raw: string | undefined | null): Set<string> {
  if (!raw || raw.trim().length === 0) return new Set();
  const set = new Set<string>();
  for (const part of raw.split(',')) {
    const email = normaliseEmail(part);
    if (email.includes('@')) set.add(email);
  }
  return set;
}

export function isPlatformAdminEmail(
  email: string,
  allowlist: ReadonlySet<string>,
): boolean {
  return allowlist.has(normaliseEmail(email));
}
