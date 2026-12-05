/**
 * Ownership verification codes for self-serve creator pages.
 * Domain module: no Next.js imports.
 */
import { randomBytes } from 'node:crypto';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/**
 * Generate a short human-friendly code like `DD-A1B2`.
 * Avoids ambiguous characters (0/O, 1/I).
 */
export function generateOwnershipVerificationCode(): string {
  const bytes = randomBytes(4);
  let body = '';
  for (let i = 0; i < 4; i += 1) {
    body += CODE_ALPHABET[bytes[i]! % CODE_ALPHABET.length];
  }
  return `DD-${body}`;
}
