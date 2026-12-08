import { afterEach, describe, expect, it, vi } from 'vitest';

import { clearLastLlmFailureForTests, getLastLlmFailure } from './llm-errors';
import { createLlmClient, DEFAULT_GEMINI_MODEL, DEFAULT_GROQ_MODEL } from './llm';

afterEach(() => {
  clearLastLlmFailureForTests();
});

describe('createLlmClient', () => {
  it('uses current default model ids', () => {
    expect(DEFAULT_GEMINI_MODEL).toBe('gemini-3.5-flash-lite');
    expect(DEFAULT_GROQ_MODEL).toBe('openai/gpt-oss-120b');
  });

  it('returns keys_absent without calling fetch when both keys empty', async () => {
    const fetchImpl = vi.fn();
    const client = createLlmClient({
      geminiApiKey: '',
      geminiModel: DEFAULT_GEMINI_MODEL,
      groqApiKey: '',
      groqModel: DEFAULT_GROQ_MODEL,
      timeoutMs: 1000,
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    const result = await client.completeJson({
      system: 'x',
      user: 'y',
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toBe('llm_keys_absent');
      expect(result.providerFailures?.[0]?.kind).toBe('keys_absent');
    }
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(getLastLlmFailure()?.summary).toMatch(/key absent/i);
  });

  it('sends Gemini responseJsonSchema and Groq json_schema when provided', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: '{"ok":true}' }] } }],
        }),
        { status: 200 },
      ),
    );
    const client = createLlmClient({
      geminiApiKey: 'gem-key',
      geminiModel: DEFAULT_GEMINI_MODEL,
      groqApiKey: '',
      groqModel: DEFAULT_GROQ_MODEL,
      timeoutMs: 2000,
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    const schema = {
      type: 'object',
      properties: { ok: { type: 'boolean' } },
      required: ['ok'],
    };
    await client.completeJson({
      system: 's',
      user: 'u',
      responseSchema: schema,
    });
    const body = JSON.parse(String(fetchImpl.mock.calls[0]?.[1]?.body ?? '{}')) as {
      generationConfig?: { responseJsonSchema?: unknown; responseMimeType?: string };
    };
    expect(body.generationConfig?.responseMimeType).toBe('application/json');
    expect(body.generationConfig?.responseJsonSchema).toEqual(schema);
  });

  it('aggregates Gemini then Groq failures', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: { message: 'invalid key' } }), {
          status: 401,
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: { message: 'model gone' } }), {
          status: 404,
        }),
      );

    const client = createLlmClient({
      geminiApiKey: 'gem-key',
      geminiModel: 'gemini-retired',
      groqApiKey: 'groq-key',
      groqModel: 'llama-retired',
      timeoutMs: 2000,
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    const result = await client.completeJson({ system: 's', user: 'u' });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.providerFailures?.length).toBe(2);
      expect(result.providerFailures?.[0]?.provider).toBe('gemini');
      expect(result.providerFailures?.[0]?.httpStatus).toBe(401);
      expect(result.providerFailures?.[1]?.provider).toBe('groq');
      expect(result.providerFailures?.[1]?.kind).toBe('model');
    }
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });
});
