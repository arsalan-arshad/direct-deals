import { describe, expect, it } from 'vitest';

import {
  adminReasonFromStoredError,
  buildScreeningErrorFromFailures,
  classifyHttpFailure,
  formatProviderFailuresForAdmin,
  parseScreeningError,
  sanitizeProviderMessage,
  serializeScreeningError,
} from './llm-errors';

describe('llm-errors', () => {
  it('classifies 401 as auth and 404 as model', () => {
    expect(classifyHttpFailure('gemini', 401, 'API key not valid').kind).toBe(
      'auth',
    );
    expect(classifyHttpFailure('gemini', 404, 'model not found').kind).toBe(
      'model',
    );
    expect(classifyHttpFailure('groq', 429, 'rate').kind).toBe('rate_limit');
  });

  it('redacts key-looking fragments from provider messages', () => {
    expect(sanitizeProviderMessage('bad key=AIzaSyDummySecretValueHere')).not.toMatch(
      /AIzaSy/,
    );
    expect(sanitizeProviderMessage(`gsk_${'x'.repeat(40)}`)).toMatch(/redacted/);
  });

  it('formats admin reason from both provider failures', () => {
    const at = '2026-12-08T00:00:00.000Z';
    const summary = formatProviderFailuresForAdmin([
      {
        provider: 'gemini',
        code: 'gemini_http_401',
        message: 'invalid key',
        kind: 'auth',
        model: 'gemini-3.5-flash-lite',
        httpStatus: 401,
        at,
      },
      {
        provider: 'groq',
        code: 'llm_keys_absent',
        message: 'key absent',
        kind: 'keys_absent',
        model: null,
        at,
      },
    ]);
    expect(summary).toMatch(/Gemini: 401/i);
    expect(summary).toMatch(/Groq: key absent/i);
  });

  it('round-trips screening error JSON and parses legacy plain codes', () => {
    const detail = buildScreeningErrorFromFailures([
      {
        provider: 'none',
        code: 'llm_keys_absent',
        message: 'GEMINI_API_KEY and GROQ_API_KEY are both empty',
        kind: 'keys_absent',
        model: null,
        at: '2026-12-08T00:00:00.000Z',
      },
    ]);
    const raw = serializeScreeningError(detail);
    expect(parseScreeningError(raw)?.code).toBe('llm_keys_absent');
    expect(adminReasonFromStoredError('llm_keys_absent')).toMatch(/llm_keys_absent/);
  });
});
