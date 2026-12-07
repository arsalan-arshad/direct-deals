import { expect, test } from '@playwright/test';

test.describe('accessibility pass', () => {
  test('home has skip link and labelled sign-in path', async ({ page }) => {
    await page.goto('/');
    const skip = page.getByRole('link', { name: /Skip to main content/i });
    await expect(skip).toHaveCount(1);
    await expect(page.getByRole('heading', { name: 'Direct Deals' })).toBeVisible();
    await page.getByRole('link', { name: /Creators: create your page/i }).click();
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByTestId('magic-link-email')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Send magic link' })).toBeVisible();
  });

  test('brief form fields are labelled when creator is live', async ({ page }) => {
    const probe = await page.request.get('/@alexsample');
    if (probe.status() === 404) {
      test.skip();
    }
    await page.goto('/@alexsample/brief');
    await expect(page.getByLabel(/Brand name/i)).toBeVisible();
    await expect(page.getByLabel(/Work email/i)).toBeVisible();
    await expect(page.getByLabel(/Budget range/i)).toBeVisible();
    // Keyboard: tab into brand name
    await page.keyboard.press('Tab');
    // At least one interactive control should be focusable without error.
    await expect(page.locator(':focus')).toHaveCount(1);
  });
});
