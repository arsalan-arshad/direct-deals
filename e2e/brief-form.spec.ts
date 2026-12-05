import { expect, test } from '@playwright/test';

test.describe('brand brief form', () => {
  test('Select on public page pre-selects package (soft-nav handoff)', async ({ page }) => {
    const probe = await page.request.get('/@alexsample');
    if (probe.status() === 404) {
      test.skip();
    }

    await page.goto('/@alexsample');
    await expect(page.getByRole('heading', { name: /Alex Sample/i })).toBeVisible();

    // First: generic CTA → "Not sure"
    await page.getByRole('link', { name: /^Send a brief$/i }).first().click();
    await expect(page).toHaveURL(/\/@alexsample\/brief$/);
    await expect(page.locator('#packageId')).toHaveValue('not_sure');

    // Back, then Select a specific package → that package id in the query + select
    await page.getByRole('link', { name: /Back to Alex Sample/i }).click();
    await expect(page).toHaveURL(/\/@alexsample$/);

    const selectLinks = page.getByRole('link', { name: /^Select$/i });
    const selectCount = await selectLinks.count();
    expect(selectCount).toBeGreaterThan(0);

    const firstSelect = selectLinks.first();
    const href = await firstSelect.getAttribute('href');
    expect(href).toMatch(/\/@alexsample\/brief\?package=/);
    const packageId = new URL(href!, 'http://localhost').searchParams.get('package');
    expect(packageId).toBeTruthy();

    await firstSelect.click();
    await expect(page).toHaveURL(new RegExp(`/@alexsample/brief\\?package=${packageId}`));
    await expect(page.getByRole('heading', { name: /Send a brief to Alex Sample/i })).toBeVisible();
    await expect(page.locator('#packageId')).toHaveValue(packageId!);

    // Soft-nav to a different package must update the select (sticky defaultValue bug).
    await page.getByRole('link', { name: /Back to Alex Sample/i }).click();
    await expect(page).toHaveURL(/\/@alexsample$/);

    if (selectCount < 2) {
      return;
    }
    const secondSelect = page.getByRole('link', { name: /^Select$/i }).nth(1);
    const href2 = await secondSelect.getAttribute('href');
    const packageId2 = new URL(href2!, 'http://localhost').searchParams.get('package');
    expect(packageId2).toBeTruthy();
    expect(packageId2).not.toBe(packageId);

    await secondSelect.click();
    await expect(page).toHaveURL(new RegExp(`/@alexsample/brief\\?package=${packageId2}`));
    await expect(page.locator('#packageId')).toHaveValue(packageId2!);
  });

  test('submit → confirmation → status page (no creator contact leakage)', async ({
    page,
    request,
  }) => {
    const probe = await request.get('/@alexsample');
    if (probe.status() === 404) {
      test.skip();
    }

    await page.goto('/@alexsample/brief');
    await page.locator('#brandName').fill('Harbour Swim Co');
    await page.locator('#brandWebsiteUrl').fill('https://harbourswim.example');
    await page.locator('#contactName').fill('Sam Tester');
    await page.locator('#contactEmail').fill(`sam+e2e-${Date.now()}@harbourswim.example`);
    await page.locator('#budgetRange').selectOption('1000-2500');
    await page.locator('input[name="consentShareContact"]').check();

    const submitResponse = page.waitForResponse(
      (res) => res.url().includes('/api/briefs') && res.request().method() === 'POST',
    );
    await page.getByRole('button', { name: /Submit brief/i }).click();
    const apiRes = await submitResponse;
    expect(apiRes.status()).toBe(201);

    await expect(page.getByText(/Your brief is under review/i)).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText(/s\*\*\*@harbourswim\.example/i)).toBeVisible();
    // Must never show creator/agency private emails on confirmation.
    await expect(page.locator('body')).not.toContainText(/@sampletalent\.example/i);

    const statusHref = await page.getByRole('link', { name: /Check brief status/i }).getAttribute('href');
    expect(statusHref).toBeTruthy();
    // Hard navigation: App Router soft nav can leave the confirmation tree in the document.
    await page.goto(statusHref!);
    await expect(page.getByRole('heading', { name: /Your brief to Alex Sample/i })).toBeVisible();
    await expect(page.locator('dd', { hasText: 'Under review' })).toBeVisible();
    await expect(page.locator('main')).not.toContainText(/Gatekeeper/i);
    await expect(page.locator('main')).not.toContainText(/score/i);
  });

  test('honeypot returns 201 without creating a usable status token', async ({ request }) => {
    const res = await request.post('/api/briefs', {
      data: {
        creatorHandle: 'alexsample',
        brandName: 'Bot Brand',
        brandWebsiteUrl: 'https://bot.example',
        contactName: 'Bot',
        contactEmail: 'bot@bot.example',
        budgetRange: 'prefer_not_to_say',
        consentShareContact: true,
        company: 'Acme Spam Inc',
      },
    });
    if (!process.env.DATABASE_URL && res.status() === 503) {
      test.skip();
    }
    expect(res.status()).toBe(201);
    const json = await res.json();
    expect(json.statusToken).toBeNull();
  });
});
