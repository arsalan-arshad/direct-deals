/**
 * Peppered hashes for IPs / emails used in rate limits and the email ledger.
 * Never log raw PII. Domain module: no Next.js imports.
 */
import { createHash } from 'node:crypto';

/** SHA-256 hex of `pepper:normalisedValue`. Empty pepper still hashes (dev/CI). */
export function hashWithPepper(value: string, pepper: string): string {
  const normalised = value.trim().toLowerCase();
  return createHash('sha256')
    .update(`${pepper}:${normalised}`, 'utf8')
    .digest('hex');
}

/** Lower-case email domain after `@`, or empty if malformed. */
export function emailDomain(email: string): string {
  const at = email.lastIndexOf('@');
  if (at < 0 || at === email.length - 1) return '';
  return email.slice(at + 1).trim().toLowerCase();
}
