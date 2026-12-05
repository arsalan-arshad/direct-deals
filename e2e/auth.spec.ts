import { expect, test } from '@playwright/test';

test.describe('auth pages', () => {
  test('login page renders and explains missing config in CI', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByRole('heading', { name: 'Sign in to Direct Deals' })).toBeVisible();
    await expect(page.getByLabel('Email')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Send magic link' })).toBeVisible();
  });

  test('dashboard redirects unauthenticated users to login with next=', async ({
    page,
  }) => {
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login\?next=%2Fdashboard/);
  });

  test('admin redirects unauthenticated users to login with next=', async ({ page }) => {
    await page.goto('/admin');
    await expect(page).toHaveURL(/\/login\?next=/);
  });

  test('verify page uses neutral copy (no email enumeration)', async ({ page }) => {
    await page.goto('/verify');
    await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible();
    await expect(page.getByTestId('verify-neutral-copy')).toContainText(
      'If this email can sign in, we sent a link',
    );
  });
});
