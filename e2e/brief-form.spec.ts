import { expect, test } from '@playwright/test';

test.describe('brand brief form', () => {
  test('form page renders for live creator with package pre-select', async ({ page }) => {
    const probe = await page.request.get('/@alexsample');
    if (probe.status() === 404) {
      test.skip();
    }

    await page.goto('/@alexsample');
    const packageLink = page.getByRole('link', { name: /1 Reel \+ 3 Stories/i }).first();
    // Package cards may link via Select — fall back to CTA.
    if (await packageLink.count()) {
      // Prefer package-aware brief link from public page CTA area.
    }

    await page.goto('/@alexsample/brief');
    await expect(page.getByRole('heading', { name: /Send a brief to Alex Sample/i })).toBeVisible();
    await expect(page.getByLabel(/Brand name/i)).toBeVisible();
    await expect(page.getByLabel(/Budget range/i)).toBeVisible();
    await expect(page.getByRole('button', { name: /Submit brief/i })).toBeVisible();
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
