import { expect, test } from '@playwright/test';

import { createAlexSampleSessionCookie } from './helpers/seed-session';

test.describe('happy path: public → brief → dashboard decision', () => {
  test('submit brief, open dashboard, accept without early contact leak', async ({
    page,
    request,
  }) => {
    const probe = await request.get('/@alexsample');
    if (probe.status() === 404) {
      test.skip();
    }

    await page.goto('/@alexsample');
    await expect(page.getByRole('heading', { name: 'Alex Sample' })).toBeVisible();

    await page.goto('/@alexsample/brief');
    const stamp = Date.now();
    const brandName = `Happy Path Brand ${stamp}`;
    const uniqueEmail = `sam+happy-${stamp}@harbourswim.example`;
    await page.locator('#brandName').fill(brandName);
    await page.locator('#brandWebsiteUrl').fill('https://harbourswim.example');
    await page.locator('#contactName').fill('Sam Tester');
    await page.locator('#contactEmail').fill(uniqueEmail);
    await page.locator('#budgetRange').selectOption('1000-2500');
    await page.locator('input[name="consentShareContact"]').check();

    const submitResponse = page.waitForResponse(
      (res) => res.url().includes('/api/briefs') && res.request().method() === 'POST',
    );
    await page.getByRole('button', { name: /Submit brief/i }).click();
    const apiRes = await submitResponse;
    expect(apiRes.status()).toBe(201);
    const created = (await apiRes.json()) as { briefId?: string };
    expect(created.briefId).toBeTruthy();

    await expect(page.getByText(/Your brief is under review/i)).toBeVisible({
      timeout: 10_000,
    });
    // Brand confirmation must not expose creator private email.
    await expect(page.locator('body')).not.toContainText(/@sampletalent\.example/i);

    // Screening runs in after(); fake/needs_review is fine — humans still decide.
    const sessionCookie = await createAlexSampleSessionCookie();
    if (!sessionCookie) {
      // Auth not configured in this environment — brief path already proved.
      test.info().annotations.push({
        type: 'note',
        description: 'Skipped dashboard accept: AUTH_SECRET or seed session unavailable',
      });
      return;
    }

    await page.context().addCookies([
      {
        name: sessionCookie.name,
        value: sessionCookie.value,
        url: process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:3000',
        httpOnly: true,
        sameSite: 'Lax',
      },
    ]);

    await page.goto('/dashboard');
    await expect(page).not.toHaveURL(/\/login/);
    await expect(page.getByRole('heading', { name: /Briefs/i })).toBeVisible({
      timeout: 15_000,
    });

    // Open the submitted brief (unique brand name).
    const briefLink = page.getByRole('link', { name: brandName }).first();
    await expect(briefLink).toBeVisible({ timeout: 15_000 });
    const briefHref = await briefLink.getAttribute('href');
    expect(briefHref).toBeTruthy();

    // Contacts must stay hidden on the inbox while status is New.
    await expect(page.getByRole('main').filter({ hasText: 'Briefs' })).not.toContainText(
      uniqueEmail,
    );

    // Hard navigation: App Router soft nav can leave two <main> trees in the document.
    await page.goto(briefHref!);
    const detail = page.getByRole('main').filter({ has: page.getByRole('heading', { name: brandName }) });
    await expect(detail).toBeVisible();
    await expect(detail).not.toContainText(uniqueEmail);

    await page.getByRole('button', { name: 'Accept' }).click();
    await page.getByRole('button', { name: /Confirm accept/i }).click();
    await expect(detail.getByText(/Accepted/i).first()).toBeVisible({ timeout: 15_000 });
    // After accept, brand email may appear for the creator.
    await expect(detail).toContainText(uniqueEmail);
  });
});

