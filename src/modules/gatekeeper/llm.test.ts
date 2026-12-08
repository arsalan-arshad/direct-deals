import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  clearLastLlmFailureForTests,
  getLastLlmFailure,
  getLastLlmSuccess,
} from './llm-errors';
import {
  createLlmClient,
  DEFAULT_GEMINI_MODEL,
  DEFAULT_GROQ_MODEL,
  groqSupportsJsonSchema,
} from './llm';

afterEach(() => {
  clearLastLlmFailureForTests();
});

describe('createLlmClient', () => {
  it('uses current default model ids', () => {
    expect(DEFAULT_GEMINI_MODEL).toBe('gemini-3.5-flash-lite');
    expect(DEFAULT_GROQ_MODEL).toBe('openai/gpt-oss-120b');
  });

  it('defaults gpt-oss models to json_object (not json_schema)', () => {
    expect(groqSupportsJsonSchema('openai/gpt-oss-120b')).toBe(false);
    expect(groqSupportsJsonSchema('qwen/qwen3-32b')).toBe(true);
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

  it('sends Gemini responseJsonSchema when provided', async () => {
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
    expect(getLastLlmSuccess()?.provider).toBe('gemini');
  });

  it('retries Gemini 503 with backoff then succeeds', async () => {
    const sleep = vi.fn(async () => undefined);
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: { message: 'high demand' } }), {
          status: 503,
        }),
      )
      .mockResolvedValueOnce(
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
      sleep,
    });

    const result = await client.completeJson({ system: 's', user: 'u' });
    expect(result.ok).toBe(true);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(sleep).toHaveBeenCalledWith(1000);
  });

  it('does not record failures when recordFailures is false (health probe)', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ error: { message: 'timeout' } }), {
        status: 503,
      }),
    );
    const sleep = vi.fn(async () => undefined);
    const client = createLlmClient({
      geminiApiKey: 'gem-key',
      geminiModel: DEFAULT_GEMINI_MODEL,
      groqApiKey: '',
      groqModel: DEFAULT_GROQ_MODEL,
      timeoutMs: 500,
      fetchImpl: fetchImpl as unknown as typeof fetch,
      sleep,
      recordFailures: false,
    });

    const result = await client.completeJson({ system: 's', user: 'u' });
    expect(result.ok).toBe(false);
    expect(getLastLlmFailure()).toBeNull();
  });

  it('falls back from Groq json_schema to json_object on HTTP 400', async () => {
    const fetchImpl = vi
      .fn()
      // Gemini fails
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: { message: 'gone' } }), {
          status: 404,
        }),
      )
      // Groq json_schema 400 with failed_generation
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: {
              message: 'Failed to generate JSON',
              failed_generation: '{"partial": true',
            },
          }),
          { status: 400 },
        ),
      )
      // Groq json_object success
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            choices: [{ message: { content: '{"ok":true}' } }],
          }),
          { status: 200 },
        ),
      );

    const client = createLlmClient({
      geminiApiKey: 'gem-key',
      geminiModel: 'gemini-retired',
      groqApiKey: 'groq-key',
      // Force json_schema path via a model that still supports it
      groqModel: 'qwen/qwen3-32b',
      timeoutMs: 2000,
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    const schema = {
      type: 'object',
      properties: { ok: { type: 'boolean' } },
      required: ['ok'],
    };
    const result = await client.completeJson({
      system: 's',
      user: 'u',
      responseSchema: schema,
    });
    expect(result.ok).toBe(true);
    expect(fetchImpl).toHaveBeenCalledTimes(3);
    const groqBodies = fetchImpl.mock.calls.slice(1).map((call) => {
      const body = JSON.parse(String(call[1]?.body ?? '{}')) as {
        response_format?: { type?: string };
      };
      return body.response_format?.type;
    });
    expect(groqBodies).toEqual(['json_schema', 'json_object']);
  });

  it('uses json_object by default for openai/gpt-oss-120b', async () => {
    const fetchImpl = vi.fn().mockImplementation(async (url: string) => {
      if (String(url).includes('generativelanguage.googleapis.com')) {
        return new Response(JSON.stringify({ error: { message: 'high demand' } }), {
          status: 503,
        });
      }
      return new Response(
        JSON.stringify({
          choices: [{ message: { content: '{"ok":true}' } }],
        }),
        { status: 200 },
      );
    });

    const sleep = vi.fn(async () => undefined);
    const client = createLlmClient({
      geminiApiKey: 'gem-key',
      geminiModel: DEFAULT_GEMINI_MODEL,
      groqApiKey: 'groq-key',
      groqModel: 'openai/gpt-oss-120b',
      timeoutMs: 2000,
      fetchImpl: fetchImpl as unknown as typeof fetch,
      sleep,
    });

    const schema = {
      type: 'object',
      properties: { ok: { type: 'boolean' } },
      required: ['ok'],
    };
    const result = await client.completeJson({
      system: 's',
      user: 'u',
      responseSchema: schema,
    });
    expect(result.ok).toBe(true);
    const groqCall = fetchImpl.mock.calls.find((call) =>
      String(call[0]).includes('api.groq.com'),
    );
    expect(groqCall).toBeTruthy();
    const body = JSON.parse(String(groqCall?.[1]?.body ?? '{}')) as {
      response_format?: { type?: string };
    };
    expect(body.response_format?.type).toBe('json_object');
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
