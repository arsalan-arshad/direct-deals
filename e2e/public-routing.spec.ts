import { expect, test } from '@playwright/test';

test('bare handle without @ is rejected', async ({ request }) => {
  const res = await request.get('/alexsample');
  expect(res.status()).toBe(404);
});

test('reserved @handle is rejected', async ({ request }) => {
  const res = await request.get('/@admin');
  expect(res.status()).toBe(404);
});

test('unknown @handle is rejected (no public creator)', async ({ request }) => {
  // Proxy visibility gate returns hard 404 without needing a DB row.
  const res = await request.get('/@nosuchcreatorzz');
  expect(res.status()).toBe(404);
  const body = await res.text();
  expect(body).toMatch(/Page not found/i);
});

test('bare invent path returns styled 404 HTML', async ({ request }) => {
  const res = await request.get('/this-path-does-not-exist-zz');
  expect(res.status()).toBe(404);
  const body = await res.text();
  expect(body).toMatch(/Page not found/i);
});

test('home still boots', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Direct Deals' })).toBeVisible();
});
