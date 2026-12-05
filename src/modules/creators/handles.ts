/**
 * Creator handle validation (domain module — no Next.js imports).
 * Pattern and reserved list match docs/DATA_MODEL.md §3.4.
 */

export const HANDLE_PATTERN = /^[a-z0-9._]{2,30}$/;

/** Lowercase reserved route / product handles that must not be claimed. */
export const RESERVED_HANDLES = [
  'admin',
  'api',
  'dashboard',
  'demo',
  'login',
  'logout',
  'verify',
  'onboarding',
  'settings',
  'agency',
  'agencies',
  'brief',
  'briefs',
  'clarify',
  'brief-status',
  'privacy',
  'terms',
  'about',
  'health',
  'static',
  '_next',
  'favicon.ico',
  'robots.txt',
  'sitemap.xml',
  'direct-deals',
  'creatorops',
  'nextpart',
  'gatekeeper',
] as const;

export type ReservedHandle = (typeof RESERVED_HANDLES)[number];

const reservedSet = new Set<string>(RESERVED_HANDLES);

export type HandleValidationError =
  | 'empty'
  | 'too_short'
  | 'too_long'
  | 'invalid_chars'
  | 'reserved';

export type HandleValidationResult =
  | { ok: true; handle: string }
  | { ok: false; error: HandleValidationError };

/** Normalise for comparison: trim + lowercase. */
export function normaliseHandle(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isReservedHandle(handle: string): boolean {
  return reservedSet.has(normaliseHandle(handle));
}

/**
 * Validate a creator handle. Returns the normalised handle on success.
 * Does not check uniqueness against the database.
 */
export function validateHandle(raw: string): HandleValidationResult {
  const handle = normaliseHandle(raw);
  if (!handle) return { ok: false, error: 'empty' };
  if (handle.length < 2) return { ok: false, error: 'too_short' };
  if (handle.length > 30) return { ok: false, error: 'too_long' };
  // Reserved route names first (some include '-' / other chars outside HANDLE_PATTERN).
  if (isReservedHandle(handle)) return { ok: false, error: 'reserved' };
  if (!HANDLE_PATTERN.test(handle)) return { ok: false, error: 'invalid_chars' };
  return { ok: true, handle };
}
