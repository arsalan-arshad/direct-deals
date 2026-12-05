import { expect, test } from '@playwright/test';

/**
 * When DATABASE_URL is available, the 6th brief submit from the same effective IP
 * must 429 even if X-Forwarded-For leftmost is spoofed (we trust CF / last hop).
 * Without DB the route returns 503 — skip in that case.
 */
test.describe('brief IP rate limit', () => {
  test('6th request same IP returns 429 despite spoofed X-Forwarded-For', async ({
    request,
  }) => {
    const stableIp = '203.0.113.77';
    const payload = {
      creatorHandle: 'nonexistent-rate-limit-probe',
      brandName: 'Rate Limit Co',
      brandWebsiteUrl: 'https://rate-limit.example',
      contactName: 'Sam',
      contactEmail: 'sam@rate-limit.example',
      packageId: null,
      campaignStart: null,
      campaignEnd: null,
      campaignFlexible: true,
      budgetRange: 'prefer_not_to_say',
      productUrl: null,
      message: 'Probe',
      consentShareContact: true,
      company: '',
    };

    const statuses: number[] = [];
    for (let i = 0; i < 6; i += 1) {
      const res = await request.post('/api/briefs', {
        data: payload,
        headers: {
          'content-type': 'application/json',
          'cf-connecting-ip': stableIp,
          // Spoofed leftmost must not reset the bucket.
          'x-forwarded-for': `198.51.100.${i + 1}, ${stableIp}`,
        },
      });
      statuses.push(res.status());
      if (res.status() === 503) {
        test.skip(true, 'DATABASE_URL / rate-limit infra unavailable in this environment');
      }
    }

    // First five may be 404 (unknown creator) after limits pass; 6th must be 429.
    expect(statuses[5]).toBe(429);
  });
});
