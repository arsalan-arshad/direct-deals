import { expect, test } from '@playwright/test';

test('home page boots with Direct Deals brand', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Direct Deals' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'How it works' })).toBeVisible();
  await expect(page.getByRole('heading', { name: /Creator public page/ })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Gatekeeper screens it' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'You or your agency decide' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'See how it works' })).toHaveAttribute(
    'href',
    '#how-it-works',
  );
});

test('health endpoint returns ok', async ({ request }) => {
  const res = await request.get('/api/health');
  expect(res.ok()).toBeTruthy();
  await expect(res.json()).resolves.toEqual({ ok: true });
});
