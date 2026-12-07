/**
 * Platform-admin password check (Credentials provider).
 * Domain module: no Next.js imports. Never log the password or hash.
 */
import { createHash, timingSafeEqual } from 'node:crypto';

import { normaliseEmail } from './normalise-email';
import { isPlatformAdminEmail } from './platform-admins';

/**
 * Constant-time compare of presented password vs configured secret.
 * Both sides are SHA-256'd so length differences do not short-circuit.
 */
export function platformAdminPasswordMatches(
  presented: string,
  configured: string,
): boolean {
  if (!presented || !configured) return false;
  const a = createHash('sha256').update(presented, 'utf8').digest();
  const b = createHash('sha256').update(configured, 'utf8').digest();
  return timingSafeEqual(a, b);
}

export type AdminCredentialsGateInput = {
  email: string;
  password: string;
  configuredPassword: string;
  platformAdminEmails: ReadonlySet<string>;
  /** Existing product user flag when row found. */
  productIsPlatformAdmin: boolean | null;
};

/**
 * Whether email+password may authenticate as a platform admin.
 * Allowlist OR existing `users.is_platform_admin` + matching password.
 */
export function canUsePlatformAdminCredentials(
  input: AdminCredentialsGateInput,
): boolean {
  const email = normaliseEmail(input.email);
  if (!email.includes('@')) return false;
  if (!input.configuredPassword) return false;

  const allowlisted = isPlatformAdminEmail(email, input.platformAdminEmails);
  const productAdmin = input.productIsPlatformAdmin === true;
  if (!allowlisted && !productAdmin) return false;

  return platformAdminPasswordMatches(input.password, input.configuredPassword);
}
