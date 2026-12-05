/**
 * Demo access cookie helpers (domain — no Next.js imports).
 * Cookie carries the raw token for Path=/demo/{slug} only.
 */

export const DEMO_TOKEN_COOKIE = 'dd_demo_t';

export function demoCookiePath(slug: string): string {
  return `/demo/${encodeURIComponent(slug)}`;
}

export function parseDemoTokenCookie(
  cookieHeader: string | null | undefined,
): string | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const [rawName, ...rest] = part.trim().split('=');
    if (rawName === DEMO_TOKEN_COOKIE) {
      const value = rest.join('=').trim();
      return value ? decodeURIComponent(value) : null;
    }
  }
  return null;
}

export function serializeDemoTokenCookie(input: {
  slug: string;
  rawToken: string;
  secure: boolean;
  maxAgeSeconds?: number;
}): string {
  const maxAge = input.maxAgeSeconds ?? 60 * 60 * 24 * 30; // 30 days
  const segments = [
    `${DEMO_TOKEN_COOKIE}=${encodeURIComponent(input.rawToken)}`,
    `Path=${demoCookiePath(input.slug)}`,
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAge}`,
  ];
  if (input.secure) segments.push('Secure');
  return segments.join('; ');
}
