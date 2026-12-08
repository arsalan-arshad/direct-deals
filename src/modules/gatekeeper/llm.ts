/**
 * Gemini → Groq failover LLM client (JSON mode, timeout).
 * Domain module: no Next.js imports. Works with empty keys (returns provider none).
 */
import {
  classifyHttpFailure,
  recordLlmFailure,
  recordLlmSuccess,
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
  /**
   * When false, provider failures are logged but not stored as the admin
   * "last screening failure" (used by /api/health/llm probes).
   */
  recordFailures?: boolean;
  /** Sleep helper for retries (injectable in tests). */
  sleep?: (ms: number) => Promise<void>;
};

/** Current Gemini Developer API Flash-Lite (gemini-2.0-flash retired 1 Jun 2026). */
const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';
/** Groq free/dev replacement for llama-3.3-70b-versatile (retired 16 Aug 2026). */
const DEFAULT_GROQ_MODEL = 'openai/gpt-oss-120b';

/** Transient Gemini statuses / kinds worth retrying before Groq failover. */
const GEMINI_RETRY_DELAYS_MS = [1000, 3000] as const;

function stripJsonFences(text: string): string {
  const trimmed = text.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced?.[1]?.trim() ?? trimmed;
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isTransientGeminiFailure(failure: LlmProviderFailure): boolean {
  if (failure.kind === 'timeout' || failure.kind === 'rate_limit') return true;
  if (failure.kind === 'network') return true;
  if (failure.httpStatus === 429 || failure.httpStatus === 503) return true;
  if (failure.httpStatus != null && failure.httpStatus >= 500) return true;
  return false;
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

type ErrorBodyParse = {
  message: string;
  /** Truncated failed_generation from Groq (server log only). */
  failedGeneration?: string;
  rawSnippet?: string;
};

async function readErrorBody(response: Response): Promise<ErrorBodyParse> {
  try {
    const text = await response.text();
    try {
      const json = JSON.parse(text) as {
        error?: {
          message?: string;
          status?: string;
          code?: number | string;
          failed_generation?: string;
        };
        message?: string;
      };
      const msg =
        json.error?.message ??
        json.message ??
        (typeof json.error?.status === 'string' ? json.error.status : null);
      const failedGen =
        typeof json.error?.failed_generation === 'string'
          ? json.error.failed_generation
          : undefined;
      return {
        message: msg ? sanitizeProviderMessage(String(msg)) : sanitizeProviderMessage(text),
        failedGeneration: failedGen
          ? sanitizeProviderMessage(failedGen.slice(0, 400))
          : undefined,
        rawSnippet: sanitizeProviderMessage(text.slice(0, 400)),
      };
    } catch {
      // not JSON
    }
    return {
      message: sanitizeProviderMessage(text),
      rawSnippet: sanitizeProviderMessage(text.slice(0, 400)),
    };
  } catch {
    return { message: '' };
  }
}

function shouldRecord(config: LlmConfig): boolean {
  return config.recordFailures !== false;
}

function logFailure(
  config: LlmConfig,
  failure: LlmProviderFailure,
  extra?: { failedGeneration?: string; rawSnippet?: string },
): void {
  const tag = `[gatekeeper:llm] provider_failure`;
  console.warn(tag, {
    provider: failure.provider,
    model: failure.model,
    code: failure.code,
    kind: failure.kind,
    httpStatus: failure.httpStatus ?? null,
    message: failure.message,
    ...(extra?.failedGeneration
      ? { failedGeneration: extra.failedGeneration }
      : {}),
    ...(extra?.rawSnippet ? { errorBody: extra.rawSnippet } : {}),
    recorded: shouldRecord(config),
  });
  config.onProviderFailure?.(failure);
  if (shouldRecord(config)) {
    recordLlmFailure([failure]);
  }
}

/**
 * Models that *may* accept Groq `response_format: json_schema`.
 * gpt-oss-120b is flaky with json_schema (400 failed_generation) — prefer
 * json_object + schema-in-prompt for that family.
 */
export function groqSupportsJsonSchema(model: string): boolean {
  const m = model.trim().toLowerCase();
  if (m.startsWith('openai/gpt-oss')) return false;
  return m.startsWith('qwen/qwen3') || m.includes('muse-spark');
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

async function callGeminiOnce(
  config: LlmConfig,
  system: string,
  user: string,
  correction: string | undefined,
  responseSchema: Record<string, unknown> | undefined,
  model: string,
  at: string,
  started: number,
): Promise<LlmJsonResponse> {
  const fetchImpl = config.fetchImpl ?? fetch;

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
      const body = await readErrorBody(response);
      const classified = classifyHttpFailure('gemini', response.status, body.message);
      const failure: LlmProviderFailure = {
        provider: 'gemini',
        model,
        at,
        ...classified,
      };
      return {
        ok: false,
        provider: 'gemini',
        model,
        error: failure.code,
        latencyMs,
        providerFailures: [failure],
        _errorExtra: {
          failedGeneration: body.failedGeneration,
          rawSnippet: body.rawSnippet,
        },
      } as LlmJsonResponse & {
        _errorExtra?: { failedGeneration?: string; rawSnippet?: string };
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

type FailureExtra = { failedGeneration?: string; rawSnippet?: string };

function takeExtra(result: LlmJsonResponse): FailureExtra | undefined {
  const withExtra = result as LlmJsonResponse & { _errorExtra?: FailureExtra };
  const extra = withExtra._errorExtra;
  if (extra) delete withExtra._errorExtra;
  return extra;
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
  const at = new Date().toISOString();
  const sleep = config.sleep ?? defaultSleep;

  let result = await callGeminiOnce(
    config,
    system,
    user,
    correction,
    responseSchema,
    model,
    at,
    started,
  );

  // Retry transient 503/429/timeout/5xx before failing over to Groq.
  for (const delayMs of GEMINI_RETRY_DELAYS_MS) {
    if (result.ok) break;
    const failure = result.providerFailures?.[0];
    if (!failure || !isTransientGeminiFailure(failure)) break;
    console.warn('[gatekeeper:llm] gemini_retry', {
      code: failure.code,
      httpStatus: failure.httpStatus ?? null,
      delayMs,
    });
    await sleep(delayMs);
    result = await callGeminiOnce(
      config,
      system,
      user,
      correction,
      responseSchema,
      model,
      new Date().toISOString(),
      started,
    );
  }

  if (!result.ok && result.providerFailures?.[0]) {
    logFailure(config, result.providerFailures[0], takeExtra(result));
  }
  return result;
}

async function callGroqOnce(
  config: LlmConfig,
  model: string,
  messages: Array<{ role: string; content: string }>,
  responseFormat: Record<string, unknown>,
  started: number,
  at: string,
): Promise<LlmJsonResponse & { _errorExtra?: FailureExtra }> {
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
      const body = await readErrorBody(response);
      const classified = classifyHttpFailure('groq', response.status, body.message);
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
        _errorExtra: {
          failedGeneration: body.failedGeneration,
          rawSnippet: body.rawSnippet,
        },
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

function shouldFallbackJsonObject(
  preferred: Record<string, unknown>,
  result: LlmJsonResponse,
): boolean {
  if (result.ok) return false;
  if (preferred.type !== 'json_schema') return false;
  const failure = result.providerFailures?.[0];
  if (!failure) return false;
  // Any 400 from json_schema (incl. failed_generation) → json_object.
  return failure.httpStatus === 400;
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
  let result: LlmJsonResponse = await callGroqOnce(
    config,
    model,
    messages,
    preferred,
    started,
    at,
  );
  let extra = takeExtra(result);

  // If json_schema is rejected (HTTP 400), fall back to json_object (shape still in prompt).
  if (shouldFallbackJsonObject(preferred, result)) {
    const firstFailure = !result.ok ? result.providerFailures?.[0] : undefined;
    console.warn('[gatekeeper:llm] groq_json_schema_fallback', {
      model,
      httpStatus: firstFailure?.httpStatus ?? null,
      message: firstFailure?.message ?? null,
      failedGeneration: extra?.failedGeneration ?? null,
    });
    result = await callGroqOnce(
      config,
      model,
      messages,
      { type: 'json_object' },
      started,
      at,
    );
    extra = takeExtra(result) ?? extra;
  }

  if (!result.ok && result.providerFailures?.[0]) {
    logFailure(config, result.providerFailures[0], extra);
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
        if (gemini.ok) {
          if (shouldRecord(config)) {
            recordLlmSuccess({
              provider: gemini.provider,
              model: gemini.model,
              at: new Date().toISOString(),
            });
          }
          return gemini;
        }
        if (gemini.providerFailures) failures.push(...gemini.providerFailures);
        if (hasGroq) {
          const groq = await callGroq(
            config,
            system,
            user,
            correction,
            responseSchema,
          );
          if (groq.ok) {
            if (shouldRecord(config)) {
              recordLlmSuccess({
                provider: groq.provider,
                model: groq.model,
                at: new Date().toISOString(),
              });
            }
            return groq;
          }
          if (groq.providerFailures) failures.push(...groq.providerFailures);
          // Re-record combined (individual already logged).
          if (shouldRecord(config)) {
            recordLlmFailure(failures);
          }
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

      const groqOnly = await callGroq(config, system, user, correction, responseSchema);
      if (groqOnly.ok && shouldRecord(config)) {
        recordLlmSuccess({
          provider: groqOnly.provider,
          model: groqOnly.model,
          at: new Date().toISOString(),
        });
      }
      return groqOnly;
    },
  };
}

export { DEFAULT_GEMINI_MODEL, DEFAULT_GROQ_MODEL, GEMINI_RETRY_DELAYS_MS };
