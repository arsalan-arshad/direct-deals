/**
 * App-wide security headers (Phase 10). Pure builders — applied via next.config.ts.
 * CSP allows PostHog Cloud hosts when analytics is enabled (ADR-016).
 */

/** PostHog ingest + assets (US + EU Cloud). */
const POSTHOG_CONNECT =
  'https://*.posthog.com https://us.i.posthog.com https://eu.i.posthog.com https://us-assets.i.posthog.com https://eu-assets.i.posthog.com';

/**
 * Content-Security-Policy for Direct Deals MVP.
 * Next.js App Router needs 'unsafe-inline' for styles; scripts stay 'self' + PostHog.
 * Creator photo URLs may be https: remote — img-src allows https:.
 * Note: `next dev` may need script-src 'unsafe-eval' for React; CI E2E uses `pnpm start`
 * (production) so we keep CSP strict without unsafe-eval.
 */
export function contentSecurityPolicy(): string {
  const directives = [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline' ${POSTHOG_CONNECT}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    `connect-src 'self' ${POSTHOG_CONNECT}`,
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
  ];
  return directives.join('; ');
}

/** Headers applied to every response (plus demo-specific ones on /demo/*). */
export function appSecurityHeaders(): { key: string; value: string }[] {
  return [
    { key: 'Content-Security-Policy', value: contentSecurityPolicy() },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'X-Frame-Options', value: 'DENY' },
    {
      key: 'Strict-Transport-Security',
      value: 'max-age=31536000; includeSubDomains',
    },
    {
      key: 'Permissions-Policy',
      value: 'camera=(), microphone=(), geolocation=(), payment=()',
    },
  ];
}
