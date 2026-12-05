/**
 * Brand status-page tokens: 32 random bytes, base64url, stored as SHA-256 hex.
 * Timing-safe compare. No Next.js imports.
 */
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

/** Generate a raw status token suitable for `/brief-status/[token]`. */
export function generateStatusToken(): string {
  return randomBytes(32).toString('base64url');
}

/** SHA-256 hex of a raw token (what we store in `briefs.status_token_hash`). */
export function hashStatusToken(rawToken: string): string {
  return createHash('sha256').update(rawToken, 'utf8').digest('hex');
}

/**
 * Timing-safe equality of raw token vs stored hex hash.
 * Returns false for missing/malformed stored hashes (never throws).
 */
export function statusTokenMatches(
  rawToken: string,
  storedHash: string | null | undefined,
): boolean {
  if (!rawToken || !storedHash) return false;
  const computedHex = hashStatusToken(rawToken);
  try {
    const a = Buffer.from(computedHex, 'hex');
    const b = Buffer.from(storedHash, 'hex');
    if (a.length === 0 || a.length !== b.length) return false;
    return timingSafeEqual(a, b);
  } catch {
    return false;
  }
}
