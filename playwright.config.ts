import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { defineConfig, devices } from '@playwright/test';

const emailCapturePath =
  process.env.E2E_EMAIL_CAPTURE_PATH ??
  join(tmpdir(), 'direct-deals-e2e-emails.jsonl');

mkdirSync(tmpdir(), { recursive: true });

export default defineConfig({
  testDir: './e2e',
  globalSetup: './e2e/global-setup.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: 'list',
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:3000',
    trace: 'on-first-retry',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    // CI already runs `pnpm build`; production server avoids Next/React needing
    // script-src 'unsafe-eval' under our CSP (dev-only eval warning).
    command: process.env.CI ? 'pnpm start' : 'pnpm dev',
    url: 'http://localhost:3000/api/health',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: {
      ...process.env,
      NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000',
      AUTH_URL: process.env.AUTH_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000',
      E2E_EMAIL_CAPTURE_PATH: emailCapturePath,
      // Propagate CI-generated AUTH_SECRET / DATABASE_URL so dashboard E2E can sign in.
      ...(process.env.AUTH_SECRET ? { AUTH_SECRET: process.env.AUTH_SECRET } : {}),
      ...(process.env.DATABASE_URL ? { DATABASE_URL: process.env.DATABASE_URL } : {}),
      ...(process.env.HASH_PEPPER ? { HASH_PEPPER: process.env.HASH_PEPPER } : {}),
      ...(process.env.PLATFORM_ADMIN_EMAILS
        ? { PLATFORM_ADMIN_EMAILS: process.env.PLATFORM_ADMIN_EMAILS }
        : {}),
      ...(process.env.PLATFORM_ADMIN_PASSWORD
        ? { PLATFORM_ADMIN_PASSWORD: process.env.PLATFORM_ADMIN_PASSWORD }
        : {}),
    },
  },
});

// Expose the same path to test workers (read captured emails).
process.env.E2E_EMAIL_CAPTURE_PATH = emailCapturePath;


