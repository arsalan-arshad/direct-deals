import { afterEach, describe, expect, it, vi } from 'vitest';

describe('isAuthConfigured', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('is false when AUTH_SECRET or DATABASE_URL missing', async () => {
    vi.stubEnv('AUTH_SECRET', '');
    vi.stubEnv('DATABASE_URL', '');
    const { isAuthConfigured } = await import('./auth-configured');
    expect(isAuthConfigured()).toBe(false);
  });

  it('is true when both AUTH_SECRET and DATABASE_URL are set', async () => {
    vi.stubEnv('AUTH_SECRET', 'test-secret-value-not-for-prod');
    vi.stubEnv('DATABASE_URL', 'postgresql://user:pass@localhost:5432/direct_deals');
    const { isAuthConfigured } = await import('./auth-configured');
    expect(isAuthConfigured()).toBe(true);
  });
});
