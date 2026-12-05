/**
 * Clarifying-question tokens: same shape as status tokens (32 bytes, SHA-256 hex).
 */
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

export function generateClarifyToken(): string {
  return randomBytes(32).toString('base64url');
}

export function hashClarifyToken(rawToken: string): string {
  return createHash('sha256').update(rawToken, 'utf8').digest('hex');
}

export function clarifyTokenMatches(
  rawToken: string,
  storedHash: string | null | undefined,
): boolean {
  if (!rawToken || !storedHash) return false;
  const computedHex = hashClarifyToken(rawToken);
  try {
    const a = Buffer.from(computedHex, 'hex');
    const b = Buffer.from(storedHash, 'hex');
    if (a.length === 0 || a.length !== b.length) return false;
    return timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

/** Clarifying-question links expire after 7 days (docs/SCREENS.md S6). */
export const CLARIFY_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;
