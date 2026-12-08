/**
 * Gemini → Groq failover LLM client (JSON mode, timeout).
 * Domain module: no Next.js imports. Works with empty keys (returns provider none).
 */
import {
  classifyHttpFailure,
  recordLlmFailure,
  sanitizeProviderMessage,
  type LlmProviderFailure,
} from './llm-errors';
import type { LlmClient, LlmJsonResponse } from './types';

export type LlmConfig = {
  geminiApiKey: string;
  geminiModel: string;
  groqApiKey: string;
  groqModel: string;
  timeoutMs: number;
  fetchImpl?: typeof fetch;
  /** Optional logger for provider failures (no keys / prompts). */
  onProviderFailure?: (failure: LlmProviderFailure) => void;
};

/** Current Gemini Developer API Flash-Lite (gemini-2.0-flash retired 1 Jun 2026). */
const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';
/** Groq free/dev replacement for llama-3.3-70b-versatile (retired 16 Aug 2026). */
const DEFAULT_GROQ_MODEL = 'openai/gpt-oss-120b';

function stripJsonFences(text: string): string {
  const trimmed = text.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced?.[1]?.trim() ?? trimmed;
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
  fetchImpl: typeof fetch,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetchImpl(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function readErrorBody(response: Response): Promise<string> {
  try {
    const text = await response.text();
    // Prefer JSON error.message / error.status when present.
    try {
      const json = JSON.parse(text) as {
        error?: { message?: string; status?: string; code?: number | string };
        message?: string;
      };
      const msg =
        json.error?.message ??
        json.message ??
        (typeof json.error?.status === 'string' ? json.error.status : null);
      if (msg) return sanitizeProviderMessage(String(msg));
    } catch {
      // not JSON
    }
    return sanitizeProviderMessage(text);
  } catch {
    return '';
  }
}

function logFailure(
  config: LlmConfig,
  failure: LlmProviderFailure,
): void {
  const tag = `[gatekeeper:llm] provider_failure`;
  console.warn(tag, {
    provider: failure.provider,
    model: failure.model,
    code: failure.code,
    kind: failure.kind,
    httpStatus: failure.httpStatus ?? null,
    message: failure.message,
  });
  config.onProviderFailure?.(failure);
  recordLlmFailure([failure]);
}

/** Models known to accept Groq `response_format: json_schema`. */
export function groqSupportsJsonSchema(model: string): boolean {
  const m = model.trim().toLowerCase();
  return (
    m.startsWith('openai/gpt-oss') ||
    m.startsWith('qwen/qwen3') ||
    m.includes('muse-spark')
  );
}

function geminiGenerationConfig(responseSchema?: Record<string, unknown>) {
  const base: Record<string, unknown> = {
    responseMimeType: 'application/json',
    temperature: 0.2,
    maxOutputTokens: 1024,
  };
  if (responseSchema) {
    // Prefer JSON Schema field so Zod's toJSONSchema output works as-is.
    base.responseJsonSchema = responseSchema;
  }
  return base;
}

function groqResponseFormat(
  model: string,
  responseSchema?: Record<string, unknown>,
): Record<string, unknown> {
  if (responseSchema && groqSupportsJsonSchema(model)) {
    return {
      type: 'json_schema',
      json_schema: {
        name: 'screening_result',
        strict: true,
        schema: responseSchema,
      },
    };
  }
  return { type: 'json_object' };
}

async function callGemini(
  config: LlmConfig,
  system: string,
  user: string,
  correction?: string,
  responseSchema?: Record<string, unknown>,
): Promise<LlmJsonResponse> {
  const model = config.geminiModel.trim() || DEFAULT_GEMINI_MODEL;
  const started = Date.now();
  const fetchImpl = config.fetchImpl ?? fetch;
  const at = new Date().toISOString();

  const parts = [{ text: user }];
  if (correction) {
    parts.push({ text: correction });
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(config.geminiApiKey)}`;

  try {
    const response = await fetchWithTimeout(
      url,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: 'user', parts }],
          generationConfig: geminiGenerationConfig(responseSchema),
        }),
      },
      config.timeoutMs,
      fetchImpl,
    );

    const latencyMs = Date.now() - started;
    if (!response.ok) {
      const bodySnippet = await readErrorBody(response);
      const classified = classifyHttpFailure('gemini', response.status, bodySnippet);
      const failure: LlmProviderFailure = {
        provider: 'gemini',
        model,
        at,
        ...classified,
      };
      logFailure(config, failure);
      return {
        ok: false,
        provider: 'gemini',
        model,
        error: failure.code,
        latencyMs,
        providerFailures: [failure],
      };
    }

    const data = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = data.candidates?.[0]?.content?.parts
      ?.map((p) => p.text ?? '')
      .join('')
      .trim();
    if (!text) {
      const failure: LlmProviderFailure = {
        provider: 'gemini',
        model,
        code: 'gemini_empty',
        message: 'Empty model response',
        kind: 'empty',
        at,
      };
      logFailure(config, failure);
      return {
        ok: false,
        provider: 'gemini',
        model,
        error: 'gemini_empty',
        latencyMs,
        providerFailures: [failure],
      };
    }
    return {
      ok: true,
      provider: 'gemini',
      model,
      text: stripJsonFences(text),
      latencyMs,
    };
  } catch (err) {
    const name = err instanceof Error ? err.name : '';
    const isTimeout = name === 'AbortError';
    const failure: LlmProviderFailure = {
      provider: 'gemini',
      model,
      code: isTimeout ? 'gemini_timeout' : 'gemini_network',
      message: isTimeout ? 'Request timed out' : 'Network error',
      kind: isTimeout ? 'timeout' : 'network',
      at,
    };
    logFailure(config, failure);
    return {
      ok: false,
      provider: 'gemini',
      model,
      error: failure.code,
      latencyMs: Date.now() - started,
      providerFailures: [failure],
    };
  }
}

async function callGroqOnce(
  config: LlmConfig,
  model: string,
  messages: Array<{ role: string; content: string }>,
  responseFormat: Record<string, unknown>,
  started: number,
  at: string,
): Promise<LlmJsonResponse> {
  const fetchImpl = config.fetchImpl ?? fetch;
  try {
    const response = await fetchWithTimeout(
      'https://api.groq.com/openai/v1/chat/completions',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${config.groqApiKey}`,
        },
        body: JSON.stringify({
          model,
          messages,
          temperature: 0.2,
          max_tokens: 1024,
          response_format: responseFormat,
        }),
      },
      config.timeoutMs,
      fetchImpl,
    );

    const latencyMs = Date.now() - started;
    if (!response.ok) {
      const bodySnippet = await readErrorBody(response);
      const classified = classifyHttpFailure('groq', response.status, bodySnippet);
      const failure: LlmProviderFailure = {
        provider: 'groq',
        model,
        at,
        ...classified,
      };
      return {
        ok: false,
        provider: 'groq',
        model,
        error: failure.code,
        latencyMs,
        providerFailures: [failure],
      };
    }

    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const text = data.choices?.[0]?.message?.content?.trim();
    if (!text) {
      const failure: LlmProviderFailure = {
        provider: 'groq',
        model,
        code: 'groq_empty',
        message: 'Empty model response',
        kind: 'empty',
        at,
      };
      return {
        ok: false,
        provider: 'groq',
        model,
        error: 'groq_empty',
        latencyMs,
        providerFailures: [failure],
      };
    }
    return {
      ok: true,
      provider: 'groq',
      model,
      text: stripJsonFences(text),
      latencyMs,
    };
  } catch (err) {
    const name = err instanceof Error ? err.name : '';
    const isTimeout = name === 'AbortError';
    const failure: LlmProviderFailure = {
      provider: 'groq',
      model,
      code: isTimeout ? 'groq_timeout' : 'groq_network',
      message: isTimeout ? 'Request timed out' : 'Network error',
      kind: isTimeout ? 'timeout' : 'network',
      at,
    };
    return {
      ok: false,
      provider: 'groq',
      model,
      error: failure.code,
      latencyMs: Date.now() - started,
      providerFailures: [failure],
    };
  }
}

async function callGroq(
  config: LlmConfig,
  system: string,
  user: string,
  correction?: string,
  responseSchema?: Record<string, unknown>,
): Promise<LlmJsonResponse> {
  const model = config.groqModel.trim() || DEFAULT_GROQ_MODEL;
  const started = Date.now();
  const at = new Date().toISOString();

  const messages: Array<{ role: string; content: string }> = [
    { role: 'system', content: system },
    { role: 'user', content: user },
  ];
  if (correction) {
    messages.push({ role: 'user', content: correction });
  }

  const preferred = groqResponseFormat(model, responseSchema);
  let result = await callGroqOnce(config, model, messages, preferred, started, at);

  // If json_schema is rejected, fall back to json_object (shape still in prompt).
  if (
    !result.ok &&
    preferred.type === 'json_schema' &&
    result.providerFailures?.[0]?.httpStatus === 400
  ) {
    result = await callGroqOnce(
      config,
      model,
      messages,
      { type: 'json_object' },
      started,
      at,
    );
  }

  if (!result.ok && result.providerFailures?.[0]) {
    logFailure(config, result.providerFailures[0]);
  }
  return result;
}

/**
 * Create an LLM client. Empty keys → completeJson returns ok:false / provider none
 * without making network calls (graceful skip). When both providers fail, returns
 * combined providerFailures (never silently drops the first failure).
 */
export function createLlmClient(config: LlmConfig): LlmClient {
  const hasGemini = config.geminiApiKey.trim().length > 0;
  const hasGroq = config.groqApiKey.trim().length > 0;

  return {
    async completeJson({ system, user, correction, responseSchema }) {
      if (!hasGemini && !hasGroq) {
        const at = new Date().toISOString();
        const failure: LlmProviderFailure = {
          provider: 'none',
          model: null,
          code: 'llm_keys_absent',
          message: 'GEMINI_API_KEY and GROQ_API_KEY are both empty',
          kind: 'keys_absent',
          at,
        };
        logFailure(config, failure);
        return {
          ok: false,
          provider: 'none',
          model: null,
          error: 'llm_keys_absent',
          latencyMs: 0,
          providerFailures: [failure],
        };
      }

      const failures: LlmProviderFailure[] = [];

      if (hasGemini) {
        const gemini = await callGemini(
          config,
          system,
          user,
          correction,
          responseSchema,
        );
        if (gemini.ok) return gemini;
        if (gemini.providerFailures) failures.push(...gemini.providerFailures);
        if (hasGroq) {
          const groq = await callGroq(
            config,
            system,
            user,
            correction,
            responseSchema,
          );
          if (groq.ok) return groq;
          if (groq.providerFailures) failures.push(...groq.providerFailures);
          // Re-record combined (individual already logged).
          recordLlmFailure(failures);
          return {
            ok: false,
            provider: 'none',
            model: null,
            error: failures.map((f) => f.code).join('+') || 'llm_unavailable',
            latencyMs: (gemini.latencyMs ?? 0) + (groq.latencyMs ?? 0),
            providerFailures: failures,
          };
        }
        return { ...gemini, providerFailures: failures };
      }

      return callGroq(config, system, user, correction, responseSchema);
    },
  };
}

export { DEFAULT_GEMINI_MODEL, DEFAULT_GROQ_MODEL };
