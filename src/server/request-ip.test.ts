import { describe, expect, it } from 'vitest';

import { getRequestIp } from './request-ip';

function req(headers: Record<string, string>): Request {
  return new Request('https://deals.arsalandev.studio/api/briefs', { headers });
}

describe('getRequestIp', () => {
  it('prefers CF-Connecting-IP over X-Forwarded-For', () => {
    expect(
      getRequestIp(
        req({
          'cf-connecting-ip': '203.0.113.10',
          'x-forwarded-for': '1.2.3.4, 203.0.113.10',
        }),
      ),
    ).toBe('203.0.113.10');
  });

  it('uses the last X-Forwarded-For hop (not the spoofable first)', () => {
    expect(
      getRequestIp(req({ 'x-forwarded-for': '198.51.100.1, 203.0.113.50' })),
    ).toBe('203.0.113.50');
  });

  it('ignores a lone spoofed leftmost X-Forwarded-For when CF is set', () => {
    expect(
      getRequestIp(
        req({
          'cf-connecting-ip': '203.0.113.9',
          'x-forwarded-for': '8.8.8.8',
        }),
      ),
    ).toBe('203.0.113.9');
  });
});
