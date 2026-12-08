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
    expect(env.LOGIN_RATE_LIMIT_PER_IP_PER_HOUR).toBe(10);
    expect(env.LOGIN_MAGIC_LINK_COOLDOWN_SECONDS).toBe(300);
    expect(env.GEMINI_MODEL).toBe('gemini-3.5-flash-lite');
    expect(env.GROQ_MODEL).toBe('openai/gpt-oss-120b');
    expect(env.SCREENING_PROMPT_VERSION).toBe('dd-screen-2026-12-08-v2');
  });

  it('warns once when both LLM keys are empty', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    delete process.env.GEMINI_API_KEY;
    delete process.env.GROQ_API_KEY;
    const { getEnv, resetEnvCacheForTests } = await import('./env');
    resetEnvCacheForTests();
    getEnv();
    getEnv();
    expect(
      warn.mock.calls.some((c) =>
        String(c[0]).includes('GEMINI_API_KEY and GROQ_API_KEY'),
      ),
    ).toBe(true);
    warn.mockRestore();
  });
});
