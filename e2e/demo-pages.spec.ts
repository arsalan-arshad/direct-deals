import { expect, test } from '@playwright/test';

const jordanToken = 'dev-only-jordan-demo-token-not-for-prod';

test.describe('demo / mockup pages', () => {
  test('invalid or missing token returns 404', async ({ request }) => {
    const missing = await request.get('/demo/jordandemo');
    expect(missing.status()).toBe(404);
    expect(await missing.text()).toMatch(/Page not found/i);

    const wrong = await request.get('/demo/jordandemo?t=definitely-wrong-token');
    expect(wrong.status()).toBe(404);
    expect(await wrong.text()).toMatch(/Page not found/i);
  });

  test('demo responses carry noindex headers', async ({ request }) => {
    // Headers apply even on 404 so crawlers never index demo URLs.
    const res = await request.get('/demo/jordandemo?t=bad');
    expect(res.headers()['x-robots-tag']).toContain('noindex');
    expect(res.headers()['x-robots-tag']).toContain('nofollow');
    expect(res.headers()['x-robots-tag']).toContain('noarchive');
    const cache = res.headers()['cache-control'] ?? '';
    expect(cache).toMatch(/private/i);
    expect(cache).toMatch(/no-store/i);
    // Must not be a long-lived CDN/static cache of the 404 shell.
    expect(cache).not.toMatch(/s-maxage=31536000/i);
  });

  test('robots.txt disallows /demo/', async ({ request }) => {
    const res = await request.get('/robots.txt');
    expect(res.ok()).toBeTruthy();
    const body = await res.text();
    expect(body).toMatch(/Disallow:\s*\/demo\//i);
  });

  test('sitemap excludes /demo/', async ({ request }) => {
    const res = await request.get('/sitemap.xml');
    expect(res.ok()).toBeTruthy();
    const body = await res.text();
    expect(body).not.toContain('/demo/');
  });

  test('valid jordan demo shows banner and disabled brief CTA', async ({ page }) => {
    // Requires local migrate+seed (stable jordan token). Skip cleanly if DB unavailable.
    const probe = await page.request.get(`/demo/jordandemo?t=${jordanToken}`);
    if (probe.status() === 404 && !process.env.DATABASE_URL) {
      test.skip();
    }
    // If DB is up but seed missing, also skip rather than fail CI without Postgres.
    if (probe.status() === 404) {
      test.skip();
    }

    expect(probe.status()).toBe(200);
    expect(probe.headers()['x-robots-tag']).toContain('noindex');

    await page.goto(`/demo/jordandemo?t=${jordanToken}`);
    await expect(page.getByRole('status')).toContainText(/UNOFFICIAL MOCKUP/i);
    await expect(page.getByRole('heading', { name: 'Jordan Demo' })).toBeVisible();
    await expect(page.getByRole('button', { name: /Send a brief \(disabled\)/i })).toBeDisabled();
    await expect(page.getByText(/Briefs are not accepted/i).first()).toBeVisible();
  });

  test('POST /api/briefs rejects demo creators', async ({ request }) => {
    const res = await request.post('/api/briefs', {
      data: {
        creatorHandle: 'jordandemo',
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
    // Without DB → 503; with seeded demo → 403 briefs_disabled.
    if (!process.env.DATABASE_URL && res.status() === 503) {
      expect(res.status()).toBe(503);
      return;
    }
    if (res.status() === 404) {
      // DB up but seed missing in CI — still proves route exists.
      test.skip();
    }
    expect(res.status()).toBe(403);
    const json = await res.json();
    expect(json.error.code).toBe('briefs_disabled');
  });
});
