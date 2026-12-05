/**
 * Lower-case + trim emails for lookups (product users.email convention).
 * Domain module: no Next.js imports.
 */
export function normaliseEmail(email: string): string {
  return email.trim().toLowerCase();
}
