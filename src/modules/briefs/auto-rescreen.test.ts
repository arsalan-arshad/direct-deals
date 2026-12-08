import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./screen', () => ({
  runBriefScreening: vi.fn(),
}));

import { runBriefScreening } from './screen';
import {
  AUTO_RESCREEN_MAX_ATTEMPTS,
  runAutoRescreenAttempts,
  shouldQueueAutoRescreen,
} from './auto-rescreen';

const runBriefScreeningMock = vi.mocked(runBriefScreening);

describe('shouldQueueAutoRescreen', () => {
  it('queues when needs_review from provider none + llm error', () => {
    expect(
      shouldQueueAutoRescreen({
        finalRecommendation: 'needs_review',
        provider: 'none',
        error: JSON.stringify({
          code: 'gemini_http_503+groq_http_400',
          message: 'Gemini: 503; Groq: 400',
          providers: [],
        }),
      }),
    ).toBe(true);
  });

  it('does not queue scored outcomes', () => {
    expect(
      shouldQueueAutoRescreen({
        finalRecommendation: 'possible',
        provider: 'gemini',
        error: null,
      }),
    ).toBe(false);
  });
});

describe('runAutoRescreenAttempts', () => {
  beforeEach(() => {
    runBriefScreeningMock.mockReset();
  });

  it('retries then stops when screening succeeds', async () => {
    const sleep = vi.fn(async () => undefined);
    runBriefScreeningMock
      .mockResolvedValueOnce({
        ok: true,
        screeningState: 'needs_review',
        clarifyToken: null,
        outcome: {
          finalRecommendation: 'needs_review',
          provider: 'none',
          error: 'llm_unavailable',
        } as never,
      })
      .mockResolvedValueOnce({
        ok: true,
        screeningState: 'screened',
        clarifyToken: null,
        outcome: {
          finalRecommendation: 'possible',
          provider: 'groq',
          error: null,
        } as never,
      });

    const result = await runAutoRescreenAttempts({
      db: {} as never,
      briefId: '00000000-0000-4000-8000-000000000001',
      llmConfig: {
        geminiApiKey: '',
        geminiModel: '',
        groqApiKey: '',
        groqModel: '',
        timeoutMs: 1000,
        promptVersion: 'test',
        websiteCheckTimeoutMs: 1000,
        dailyLimitPerCreator: 0,
      },
      mailer: {
        send: async () => ({ ok: true as const, providerMessageId: 'x' }),
      },
      pepper: 'x',
      appOrigin: 'http://localhost:3000',
      sleep,
      delaysMs: [10, 20],
    });

    expect(sleep).toHaveBeenCalledTimes(2);
    expect(runBriefScreeningMock).toHaveBeenCalledTimes(2);
    expect(result.attempts).toBe(2);
    expect(result.screeningState).toBe('screened');
    expect(result.attempts).toBeLessThanOrEqual(AUTO_RESCREEN_MAX_ATTEMPTS);
  });
});
