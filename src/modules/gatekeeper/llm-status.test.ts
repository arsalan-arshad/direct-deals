import { afterEach, describe, expect, it } from 'vitest';

import { clearLastLlmFailureForTests, recordLlmFailure, recordLlmSuccess } from './llm-errors';
import {
  getLlmConfigStatus,
  isFailureOlderThanSuccess,
  mergeLlmConfigStatus,
} from './llm-status';

afterEach(() => {
  clearLastLlmFailureForTests();
});

describe('mergeLlmConfigStatus', () => {
  const keys = {
    geminiApiKey: 'g',
    groqApiKey: '',
    geminiModel: 'gemini-test',
    groqModel: 'groq-test',
  };

  it('fills last success from screening history when memory is empty', () => {
    const base = getLlmConfigStatus(keys);
    expect(base.lastSuccessAt).toBeNull();

    const merged = mergeLlmConfigStatus(base, {
      success: { at: '2026-12-09T10:00:00.000Z', summary: 'gemini (flash)' },
      failure: { at: '2026-12-08T09:00:00.000Z', summary: 'Gemini: 503' },
    });

    expect(merged.lastSuccessAt).toBe('2026-12-09T10:00:00.000Z');
    expect(merged.lastSuccessSummary).toBe('gemini (flash)');
    expect(merged.lastSuccessSource).toBe('database');
    expect(merged.lastFailureAt).toBe('2026-12-08T09:00:00.000Z');
    expect(merged.lastFailureSource).toBe('database');
    expect(merged.lastFailureResolved).toBe(true);
  });

  it('prefers in-memory success over database', () => {
    recordLlmSuccess({
      provider: 'groq',
      model: 'gpt-oss',
      at: '2026-12-10T01:00:00.000Z',
    });
    const base = getLlmConfigStatus(keys);
    const merged = mergeLlmConfigStatus(base, {
      success: { at: '2026-12-01T00:00:00.000Z', summary: 'gemini (old)' },
    });
    expect(merged.lastSuccessAt).toBe('2026-12-10T01:00:00.000Z');
    expect(merged.lastSuccessSource).toBe('memory');
  });

  it('marks memory failure older than DB success as resolved', () => {
    recordLlmFailure([
      {
        provider: 'gemini',
        code: 'gemini_http_503',
        message: 'high demand',
        kind: 'http',
        model: 'flash',
        httpStatus: 503,
        at: '2026-12-08T12:00:00.000Z',
      },
    ]);
    const base = getLlmConfigStatus(keys);
    const merged = mergeLlmConfigStatus(base, {
      success: { at: '2026-12-09T12:00:00.000Z', summary: 'gemini (flash)' },
    });
    expect(merged.lastFailureResolved).toBe(true);
    expect(isFailureOlderThanSuccess(merged.lastFailureAt, merged.lastSuccessAt)).toBe(true);
  });
});
