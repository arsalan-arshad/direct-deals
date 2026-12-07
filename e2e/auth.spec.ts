import { expect, test } from '@playwright/test';

import { clearEmailCapture, waitForMagicLink } from './helpers/email-capture';
import { ensureOnboardingProductUser } from './helpers/onboarding-user';

test.describe('auth pages', () => {
  test('login page is magic-link only (no admin credentials form)', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByRole('heading', { name: 'Sign in to Direct Deals' })).toBeVisible();
    await expect(page.getByTestId('magic-link-email')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Send magic link' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Platform admin' })).toHaveCount(0);
    await expect(page.getByTestId('admin-login-form')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Sign in as admin' })).toHaveCount(0);
  });

  test('dashboard redirects unauthenticated users to login with next=', async ({
    page,
    request,
  }) => {
    const probe = await request.get('/dashboard', { maxRedirects: 0 });
    expect(probe.status()).toBe(307);
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login\?next=%2Fdashboard/);
  });

  test('onboarding redirects unauthenticated users with next=/onboarding', async ({
    request,
  }) => {
    const res = await request.get('/onboarding', { maxRedirects: 0 });
    expect(res.status()).toBe(307);
    expect(res.headers()['location'] ?? '').toContain('next=%2Fonboarding');
  });

  test('admin shows credentials form when unauthenticated (stays on /admin)', async ({
    page,
  }) => {
    await page.goto('/admin');
    await expect(page).toHaveURL(/\/admin/);
    await expect(
      page.getByRole('heading', { name: 'Platform admin sign-in' }),
    ).toBeVisible();
    await expect(page.getByTestId('admin-login-form')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sign in as admin' })).toBeVisible();
  });

  test('admin credentials success lands in admin without invalid-credentials flash', async ({
    page,
  }) => {
    if (!process.env.DATABASE_URL || !process.env.AUTH_SECRET) {
      test.skip();
      return;
    }
    const email = (process.env.PLATFORM_ADMIN_EMAILS ?? '')
      .split(',')
      .map((v) => v.trim())
      .find(Boolean);
    const password = process.env.PLATFORM_ADMIN_PASSWORD?.trim();
    if (!email || !password) {
      test.skip();
      return;
    }

    await page.goto('/admin');
    await expect(page.getByTestId('admin-login-form')).toBeVisible();

    await page.getByLabel('Admin email').fill(email);
    await page.getByLabel('Password').fill(password);

    const error = page.getByTestId('admin-login-error');
    const adminNav = page.getByRole('navigation', { name: 'Admin' });

    const errorFlash = error
      .waitFor({ state: 'visible', timeout: 20_000 })
      .then(async () => {
        throw new Error(
          `admin login showed error: ${((await error.textContent()) ?? '').trim()}`,
        );
      });

    await page.getByRole('button', { name: 'Sign in as admin' }).click();

    await Promise.race([
      adminNav.waitFor({ state: 'visible', timeout: 20_000 }),
      errorFlash,
    ]);

    await expect(adminNav).toBeVisible();
    await expect(page.getByTestId('admin-login-form')).toHaveCount(0);
    await expect(error).toHaveCount(0);
    await expect(page.getByText('Invalid email or password.')).toHaveCount(0);
  });

  test('verify page uses neutral copy (no email enumeration)', async ({ page }) => {
    await page.goto('/verify');
    await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible();
    await expect(page.getByTestId('verify-neutral-copy')).toContainText(
      'If this email can sign in, we sent a link',
    );
  });

  test('login submit stays disabled with countdown when cooldown is stored', async ({
    page,
  }) => {
    const email = 'creator@example.com';
    const until = Date.now() + 4 * 60 * 1000 + 32 * 1000;

    await page.addInitScript(
      ({ email: storedEmail, untilMs }) => {
        window.localStorage.setItem(`dd:login_cooldown:${storedEmail}`, String(untilMs));
        window.localStorage.setItem('dd:login_last_email', storedEmail);
      },
      { email, untilMs: until },
    );

    await page.goto('/login');
    await page.getByTestId('magic-link-email').fill(email);

    const button = page.getByTestId('login-submit');
    await expect(button).toBeDisabled();
    await expect(button).toHaveText(/Resend in 4:\d{2}/);
  });

  test('verify resend shows countdown from stored cooldown', async ({ page }) => {
    const email = 'creator@example.com';
    const until = Date.now() + 3 * 60 * 1000 + 5 * 1000;

    await page.addInitScript(
      ({ email: storedEmail, untilMs }) => {
        window.localStorage.setItem(`dd:login_cooldown:${storedEmail}`, String(untilMs));
        window.localStorage.setItem('dd:login_last_email', storedEmail);
      },
      { email, untilMs: until },
    );

    await page.goto('/verify');
    const button = page.getByTestId('verify-resend');
    await expect(button).toBeVisible();
    await expect(button).toBeDisabled();
    await expect(button).toHaveText(/Resend in 3:\d{2}/);
  });

  test('magic link preserves next=/onboarding (not /dashboard)', async ({ page, request }) => {
    if (!process.env.DATABASE_URL || !process.env.AUTH_SECRET) {
      test.skip();
      return;
    }
    if (!process.env.E2E_EMAIL_CAPTURE_PATH) {
      test.skip();
      return;
    }

    const email = await ensureOnboardingProductUser();
    if (!email) {
      test.skip();
      return;
    }

    // Unauthenticated /onboarding → login with next=
    const probe = await request.get('/onboarding', { maxRedirects: 0 });
    expect(probe.status()).toBe(307);
    expect(probe.headers()['location'] ?? '').toContain('next=%2Fonboarding');

    clearEmailCapture();
    await page.goto('/login?next=%2Fonboarding');
    await expect(page.locator('input[name="next"]')).toHaveValue('/onboarding');

    await page.getByTestId('magic-link-email').fill(email);
    await page.getByTestId('login-submit').click();

    // Surface action failures (rate limit / config) instead of a bare URL timeout.
    const loginError = page.getByTestId('login-error');
    await Promise.race([
      page.waitForURL(/\/verify/, { timeout: 15_000 }),
      loginError.waitFor({ state: 'visible', timeout: 15_000 }).then(async () => {
        throw new Error(`login failed: ${await loginError.textContent()}`);
      }),
    ]);
    await expect(page).toHaveURL(/\/verify/);

    const { url } = await waitForMagicLink({ timeoutMs: 20_000 });
    expect(url).toMatch(/callbackUrl=.*onboarding|redirectTo=.*onboarding|\/onboarding/i);
    // callbackUrl should target onboarding, not the old hardcoded /dashboard.
    const callback = new URL(url).searchParams.get('callbackUrl') ?? '';
    expect(callback).toMatch(/\/onboarding/);
    expect(callback).not.toMatch(/\/dashboard\/?$/);

    await page.goto(url);
    await expect(page).toHaveURL(/\/onboarding/);
    await expect(page).not.toHaveURL(/\/dashboard/);
  });
});
