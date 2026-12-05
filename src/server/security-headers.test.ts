import { describe, expect, it } from 'vitest';

import { appSecurityHeaders, contentSecurityPolicy } from './security-headers';

describe('security headers', () => {
  it('includes CSP frame-ancestors none and PostHog connect-src', () => {
    const csp = contentSecurityPolicy();
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain('https://*.posthog.com');
    expect(csp).toContain("form-action 'self'");
    expect(csp).toContain("object-src 'none'");
  });

  it('returns referrer-policy and framing deny', () => {
    const headers = appSecurityHeaders();
    const map = Object.fromEntries(headers.map((h) => [h.key, h.value]));
    expect(map['Referrer-Policy']).toBe('strict-origin-when-cross-origin');
    expect(map['X-Frame-Options']).toBe('DENY');
    expect(map['X-Content-Type-Options']).toBe('nosniff');
    expect(map['Strict-Transport-Security']).toBe(
      'max-age=31536000; includeSubDomains',
    );
    expect(map['Content-Security-Policy']).toBe(contentSecurityPolicy());
  });
});
