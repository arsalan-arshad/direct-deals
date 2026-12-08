/**
 * Real HTTP status codes for proxy-gated routes (Cache Components must not soft-200).
 */
import { expect, test } from '@playwright/test';

import { createAlexSampleSessionCookie } from './helpers/seed-session';

function countRobotsMeta(html: string): number {
  return (html.match(/<meta[^>]+name=["']robots["'][^>]*>/gi) ?? []).length;
}

test.describe('HTTP status codes', () => {
  test('signed-in /login?next=/dashboard/agency → 307 Location /dashboard/agency', async ({
    request,
  }) => {
    const cookie = await createAlexSampleSessionCookie();
    if (!cookie) {
      test.skip();
      return;
    }

    const res = await request.get('/login?next=/dashboard/agency', {
      maxRedirects: 0,
      headers: { Cookie: `${cookie.name}=${cookie.value}` },
    });
    expect(res.status()).toBe(307);
    const location = res.headers()['location'] ?? '';
    expect(location).toMatch(/\/dashboard\/agency\/?$/);
  });

  test('signed-in /login rejects evil next → 307 /dashboard', async ({ request }) => {
    const cookie = await createAlexSampleSessionCookie();
    if (!cookie) {
      test.skip();
      return;
    }

    for (const next of ['//evil.example', 'https://evil.example']) {
      const res = await request.get(`/login?next=${encodeURIComponent(next)}`, {
        maxRedirects: 0,
        headers: { Cookie: `${cookie.name}=${cookie.value}` },
      });
      expect(res.status()).toBe(307);
      const location = res.headers()['location'] ?? '';
      expect(location).toMatch(/\/dashboard\/?$/);
      expect(location).not.toContain('evil');
    }
  });

  test('encoded / odd paths → 404 styled HTML with one robots meta', async ({
    request,
    baseURL,
  }) => {
    const origin = baseURL ?? 'http://localhost:3000';
    // Absolute URLs so `//evil.example` is a path on our host, not a protocol-relative URL.
    for (const path of ['/%2F%2Fevil.example', '/%5C%5Cevil.example']) {
      const url = `${origin}${path}`;
      const res = await request.get(url, { maxRedirects: 0 });
      expect(res.status(), url).toBe(404);
      expect(res.headers()['content-type'] ?? '', url).toMatch(/text\/html/i);
      const body = await res.text();
      expect(body, url).toMatch(/Page not found/i);
      expect(countRobotsMeta(body), url).toBe(1);
    }

    // With skipProxyUrlNormalize + Next patch, literal `//evil.example` reaches proxy
    // and returns a terminal styled 404 (no same-origin 308 collapse).
    const doubleSlash = `${origin}//evil.example`;
    const finalRes = await request.get(doubleSlash, { maxRedirects: 0 });
    expect(finalRes.status()).toBe(404);
    expect(finalRes.headers()['content-type'] ?? '').toMatch(/text\/html/i);
    const body = await finalRes.text();
    expect(body).toMatch(/Page not found/i);
    expect(countRobotsMeta(body)).toBe(1);
  });

  test('unauthenticated /dashboard → 307 /login?next=/dashboard', async ({ request }) => {
    const res = await request.get('/dashboard', { maxRedirects: 0 });
    expect(res.status()).toBe(307);
    const location = res.headers()['location'] ?? '';
    expect(location).toMatch(/\/login\?/);
    expect(location).toContain('next=%2Fdashboard');
  });

  test('unauthenticated /onboarding → 307 with next=/onboarding (not /dashboard)', async ({
    request,
  }) => {
    const res = await request.get('/onboarding', { maxRedirects: 0 });
    expect(res.status()).toBe(307);
    const location = res.headers()['location'] ?? '';
    expect(location).toContain('next=%2Fonboarding');
    expect(location).not.toContain('next=%2Fdashboard');
  });

  test('unauthenticated /dashboard/briefs/x → 307 with nested next', async ({ request }) => {
    const res = await request.get('/dashboard/briefs/00000000-0000-4000-8000-000000000099', {
      maxRedirects: 0,
    });
    expect(res.status()).toBe(307);
    const location = res.headers()['location'] ?? '';
    expect(location).toContain('next=%2Fdashboard%2Fbriefs%2F');
  });

  test('signed-in /dashboard/briefs/unowned → hard HTTP 404', async ({ request }) => {
    const cookie = await createAlexSampleSessionCookie();
    if (!cookie) {
      test.skip();
      return;
    }

    const res = await request.get('/dashboard/briefs/00000000-0000-4000-8000-000000000099', {
      maxRedirects: 0,
      headers: { Cookie: `${cookie.name}=${cookie.value}` },
    });
    expect(res.status()).toBe(404);
    const body = await res.text();
    expect(body).toMatch(/Page not found/i);
  });

  test('unauthenticated /admin → 200 with admin sign-in form HTML', async ({ request }) => {
    const res = await request.get('/admin', { maxRedirects: 0 });
    expect(res.status()).toBe(200);
    const body = await res.text();
    expect(body).toMatch(/Platform admin sign-in/i);
  });

  test('unauthenticated /admin/pages → 307 to /admin', async ({ request }) => {
    const res = await request.get('/admin/pages', { maxRedirects: 0 });
    expect(res.status()).toBe(307);
    const location = res.headers()['location'] ?? '';
    expect(location).toMatch(/\/admin\/?$/);
  });

  test('signed-in non-admin /admin → 404 styled HTML', async ({ request }) => {
    const cookie = await createAlexSampleSessionCookie();
    if (!cookie) {
      test.skip();
      return;
    }

    const res = await request.get('/admin', {
      maxRedirects: 0,
      headers: { Cookie: `${cookie.name}=${cookie.value}` },
    });
    expect(res.status()).toBe(404);
    const body = await res.text();
    expect(body).toMatch(/Page not found/i);
  });

  test('non-admin /api/admin/* → 404 JSON (not 401/403)', async ({ request }) => {
    const res = await request.post('/api/admin/demos', {
      data: { handle: 'should404' },
    });
    expect(res.status()).toBe(404);
    const json = await res.json();
    expect(json.error.code).toBe('not_found');
    expect(json.error.code).not.toBe('unauthenticated');
    expect(json.error.code).not.toBe('forbidden');
  });

  test('/nonexistent → 404 HTML Page not found', async ({ request }) => {
    const res = await request.get('/nonexistent-route-zz');
    expect(res.status()).toBe(404);
    expect(res.headers()['content-type'] ?? '').toMatch(/text\/html/i);
    const body = await res.text();
    expect(body).toMatch(/Page not found/i);
  });

  test('/@nobody → 404 HTML Page not found', async ({ request }) => {
    const res = await request.get('/@nobodyzz');
    expect(res.status()).toBe(404);
    const body = await res.text();
    expect(body).toMatch(/Page not found/i);
  });

  test('/demo/invalid → 404 HTML Page not found (no leak)', async ({ request }) => {
    const res = await request.get('/demo/not-a-real-demo?t=bad-token');
    expect(res.status()).toBe(404);
    const body = await res.text();
    expect(body).toMatch(/Page not found/i);
    // Must not reveal whether a demo slug exists or any mockup copy.
    expect(body).not.toMatch(/jordandemo/i);
    expect(body).not.toMatch(/UNOFFICIAL MOCKUP/i);
    expect(body).not.toMatch(/Briefs are not accepted/i);
  });

  test('/@pending-style unknown handle → 404 HTML', async ({ request }) => {
    // pending_review / unknown handles share the same public 404
    const res = await request.get('/@pendingcreatorzz');
    expect(res.status()).toBe(404);
    const body = await res.text();
    expect(body).toMatch(/Page not found/i);
  });

  test('POST /api/briefs unknown handle → 404 creator_not_found', async ({ request }) => {
    const res = await request.post('/api/briefs', {
      data: {
        creatorHandle: 'nosuchcreatorzz',
        brandName: 'Example Brand',
        brandWebsiteUrl: 'https://brand.example',
        contactName: 'Sam',
        contactEmail: 'sam@brand.example',
        packageId: null,
        campaignFlexible: false,
        budgetRange: 'prefer_not_to_say',
        consentShareContact: true,
        company: '',
      },
    });
    if (!process.env.DATABASE_URL && res.status() === 503) {
      expect(res.status()).toBe(503);
      return;
    }
    expect(res.status()).toBe(404);
    const json = await res.json();
    expect(json.error.code).toBe('creator_not_found');
    expect(json.error.message).toMatch(/not available/i);
  });

  test('bad brief-status token → 404 HTML', async ({ request }) => {
    const res = await request.get('/brief-status/not-a-real-token-zzzz');
    expect(res.status()).toBe(404);
    const body = await res.text();
    expect(body).toMatch(/Page not found/i);
  });
});
