import { describe, expect, it } from 'vitest';

import { createMemoryScreeningCache } from './cache';
import type { ScreeningOutcome } from './types';

function baseOutcome(
  overrides: Partial<ScreeningOutcome> = {},
): ScreeningOutcome {
  return {
    promptVersion: 'v1',
    provider: 'gemini',
    model: 'test',
    deterministic: {
      websiteReachable: 'pass',
      websiteParked: 'pass',
      emailDomainMatch: 'pass',
      freeMail: 'pass',
      noGoMatch: { result: 'pass', categories: [] },
      budgetFit: 'pass',
    },
    result: null,
    finalScore: 80,
    finalRecommendation: 'strong',
    finalSummary: 'ok',
    schemaValid: true,
    adjusted: false,
    clarifyingQuestions: [],
    latencyMs: 1,
    error: null,
    errorDetail: null,
    cacheHit: false,
    ...overrides,
  };
}

describe('createMemoryScreeningCache', () => {
  it('stores successful outcomes and returns them', () => {
    const cache = createMemoryScreeningCache(60_000);
    const value = baseOutcome();
    cache.set('k1', value);
    expect(cache.get('k1')?.finalScore).toBe(80);
  });

  it('refuses to cache failed / needs_review outcomes', () => {
    const cache = createMemoryScreeningCache(60_000);
    cache.set(
      'fail',
      baseOutcome({
        finalRecommendation: 'needs_review',
        finalScore: null,
        schemaValid: false,
        error: '{"code":"llm_keys_absent"}',
        errorDetail: {
          code: 'llm_keys_absent',
          message: 'keys absent',
          at: '2026-12-08T00:00:00.000Z',
          providers: [],
        },
      }),
    );
    expect(cache.get('fail')).toBeUndefined();
  });
});
