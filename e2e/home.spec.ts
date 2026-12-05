import { expect, test } from '@playwright/test';

test('home page boots with Direct Deals brand', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Direct Deals' })).toBeVisible();
});

test('health endpoint returns ok', async ({ request }) => {
  const res = await request.get('/api/health');
  expect(res.ok()).toBeTruthy();
  await expect(res.json()).resolves.toEqual({ ok: true });
});
