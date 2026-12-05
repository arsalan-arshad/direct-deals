import { afterEach, describe, expect, it, vi } from 'vitest';

describe('getEnv', () => {
  afterEach(() => {
    // Clear module cache so schema re-parses with fresh process.env.
    vi.resetModules();
  });

  it('parses defaults for optional scaffold vars', async () => {
    const { getEnv } = await import('./env');
    const env = getEnv();
    expect(env.NEXT_PUBLIC_APP_URL).toMatch(/^https?:\/\//);
    expect(env.LLM_TIMEOUT_MS).toBe(8000);
    expect(env.STATS_STALE_AFTER_DAYS).toBe(30);
  });
});
