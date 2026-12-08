import { afterEach, describe, expect, it, vi } from 'vitest';

import { EVAL_CASES } from './__fixtures__/eval-cases';
import { screenBrief } from './index';
import {
  clearLastLlmFailureForTests,
  getLastLlmFailure,
} from './llm-errors';
import type { LlmClient, ScreeningInput } from './types';

afterEach(() => {
  clearLastLlmFailureForTests();
});

function mockLlm(json: unknown): LlmClient {
  return {
    completeJson: vi.fn(async () => ({
      ok: true as const,
      provider: 'gemini' as const,
      model: 'gemini-test',
      text: JSON.stringify(json),
      latencyMs: 12,
    })),
  };
}

function absentLlm(): LlmClient {
  return {
    completeJson: vi.fn(async () => ({
      ok: false as const,
      provider: 'none' as const,
      model: null,
      error: 'llm_keys_absent',
      latencyMs: 0,
    })),
  };
}

const baseInput: ScreeningInput = EVAL_CASES[0]!.input;

describe('screenBrief', () => {
  it('returns needs_review when LLM keys are absent', async () => {
    const outcome = await screenBrief(baseInput, {
      llm: absentLlm(),
      fetchWebsite: async () =>
        new Response('<html><title>ok</title></html>', { status: 200 }),
      websiteCheckTimeoutMs: 1000,
    });
    expect(outcome.finalRecommendation).toBe('needs_review');
    expect(outcome.schemaValid).toBe(false);
    expect(outcome.provider).toBe('none');
    expect(outcome.error).toMatch(/llm_keys_absent/);
    expect(outcome.errorDetail?.code).toBe('llm_keys_absent');
  });

  it('does not cache needs_review failures across calls', async () => {
    const { createMemoryScreeningCache } = await import('./cache');
    const cache = createMemoryScreeningCache();
    const llm = absentLlm();
    const deps = {
      llm,
      cache,
      fetchWebsite: async () =>
        new Response('<html><title>ok</title></html>', { status: 200 }),
      websiteCheckTimeoutMs: 1000,
    };
    await screenBrief(baseInput, deps);
    await screenBrief(baseInput, deps);
    expect(llm.completeJson).toHaveBeenCalledTimes(2);
  });

  it('validates LLM JSON and applies post-checks', async () => {
    const llmJson = {
      score: 88,
      recommendation: 'strong',
      summary: 'Serious, fits, budget OK',
      parts: {
        brand_legitimacy: 28,
        fit_with_creator: 22,
        budget_fit: 22,
        brief_clarity: 16,
      },
      checks: {
        brand_legitimacy: { result: 'pass', notes: 'ok' },
        budget_fit: { result: 'pass', notes: 'ok' },
        no_go_conflict: { result: 'pass', categories: [] },
      },
      clarifying_questions: [],
      flags: [],
      internal_notes: 'Clear.',
    };
    const outcome = await screenBrief(baseInput, {
      llm: mockLlm(llmJson),
      fetchWebsite: async () =>
        new Response('<html><title>Harbour</title></html>', { status: 200 }),
      budgetRangeMaxMinor: 250_000,
      budgetRangeCurrency: 'AUD',
    });
    expect(outcome.schemaValid).toBe(true);
    expect(outcome.finalRecommendation).toBe('strong');
    expect(outcome.finalScore).toBe(88);
  });

  it('retries once then falls back on invalid schema', async () => {
    const completeJson = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        provider: 'gemini',
        model: 'gemini-test',
        text: '{"not":"valid"}',
        latencyMs: 5,
      })
      .mockResolvedValueOnce({
        ok: true,
        provider: 'gemini',
        model: 'gemini-test',
        text: '{"still":"bad"}',
        latencyMs: 5,
      });

    const outcome = await screenBrief(baseInput, {
      llm: { completeJson },
      fetchWebsite: async () =>
        new Response('<html><title>ok</title></html>', { status: 200 }),
    });
    expect(completeJson).toHaveBeenCalledTimes(2);
    expect(completeJson.mock.calls[0]?.[0]?.responseSchema).toBeTruthy();
    expect(outcome.finalRecommendation).toBe('needs_review');
    expect(outcome.schemaValid).toBe(false);
    expect(outcome.errorDetail?.code).toBe('schema_invalid');
    expect(getLastLlmFailure()?.summary).toBeTruthy();
  });

  it('repairs missing checks/parts on one retry with a realistic response', async () => {
    const { SCREENING_RESULT_EXAMPLE } = await import('./schema-json');
    const incomplete = {
      score: 82,
      recommendation: 'strong',
      summary: 'Serious, fits, budget OK',
      // Missing parts + checks — the live failure mode.
      clarifying_questions: [],
      flags: [],
      internal_notes: 'incomplete',
    };
    const completeJson = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        provider: 'gemini',
        model: 'gemini-test',
        text: JSON.stringify(incomplete),
        latencyMs: 5,
      })
      .mockResolvedValueOnce({
        ok: true,
        provider: 'gemini',
        model: 'gemini-test',
        text: JSON.stringify(SCREENING_RESULT_EXAMPLE),
        latencyMs: 8,
      });

    const outcome = await screenBrief(baseInput, {
      llm: { completeJson },
      fetchWebsite: async () =>
        new Response('<html><title>ok</title></html>', { status: 200 }),
    });
    expect(completeJson).toHaveBeenCalledTimes(2);
    const repair = completeJson.mock.calls[1]?.[0];
    expect(repair?.correction).toMatch(/parts|checks|invalid/i);
    expect(outcome.schemaValid).toBe(true);
    expect(outcome.finalScore).toBe(SCREENING_RESULT_EXAMPLE.score);
    expect(outcome.finalRecommendation).toBe('strong');
  });

  it('caps clarifying questions and respects allowClarifyingQuestions=false', async () => {
    const llmJson = {
      score: 62,
      recommendation: 'possible',
      summary: 'Real-looking brand; package and budget unclear',
      parts: {
        brand_legitimacy: 20,
        fit_with_creator: 15,
        budget_fit: 12,
        brief_clarity: 15,
      },
      checks: {
        brand_legitimacy: { result: 'pass', notes: 'ok' },
        budget_fit: { result: 'unknown', notes: 'unknown' },
        no_go_conflict: { result: 'pass', categories: [] },
      },
      clarifying_questions: [
        'Which package are you interested in?',
        'Do you have a budget range in mind?',
        'Third should be dropped',
      ],
      flags: ['budget_unknown'],
      internal_notes: 'Ask for clarity.',
    };
    const outcome = await screenBrief(
      { ...baseInput, allowClarifyingQuestions: false },
      {
        llm: mockLlm(llmJson),
        fetchWebsite: async () =>
          new Response('<html><title>ok</title></html>', { status: 200 }),
      },
    );
    expect(outcome.clarifyingQuestions).toEqual([]);
  });

  it('has at least 15 fictional eval fixtures', () => {
    expect(EVAL_CASES.length).toBeGreaterThanOrEqual(15);
  });
});
