/**
 * Gemini → Groq failover LLM client (JSON mode, timeout).
 * Domain module: no Next.js imports. Works with empty keys (returns provider none).
 */
import type { LlmClient, LlmJsonResponse } from './types';

export type LlmConfig = {
  geminiApiKey: string;
  geminiModel: string;
  groqApiKey: string;
  groqModel: string;
  timeoutMs: number;
  fetchImpl?: typeof fetch;
};

const DEFAULT_GEMINI_MODEL = 'gemini-2.0-flash';
const DEFAULT_GROQ_MODEL = 'llama-3.3-70b-versatile';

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

async function callGemini(
  config: LlmConfig,
  system: string,
  user: string,
  correction?: string,
): Promise<LlmJsonResponse> {
  const model = config.geminiModel.trim() || DEFAULT_GEMINI_MODEL;
  const started = Date.now();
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
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.2,
            maxOutputTokens: 1024,
          },
        }),
      },
      config.timeoutMs,
      fetchImpl,
    );

    const latencyMs = Date.now() - started;
    if (response.status === 429 || response.status >= 500) {
      return {
        ok: false,
        provider: 'gemini',
        model,
        error: `gemini_http_${response.status}`,
        latencyMs,
      };
    }
    if (!response.ok) {
      return {
        ok: false,
        provider: 'gemini',
        model,
        error: `gemini_http_${response.status}`,
        latencyMs,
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
      return {
        ok: false,
        provider: 'gemini',
        model,
        error: 'gemini_empty',
        latencyMs,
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
    return {
      ok: false,
      provider: 'gemini',
      model,
      error: name === 'AbortError' ? 'gemini_timeout' : 'gemini_network',
      latencyMs: Date.now() - started,
    };
  }
}

async function callGroq(
  config: LlmConfig,
  system: string,
  user: string,
  correction?: string,
): Promise<LlmJsonResponse> {
  const model = config.groqModel.trim() || DEFAULT_GROQ_MODEL;
  const started = Date.now();
  const fetchImpl = config.fetchImpl ?? fetch;

  const messages: Array<{ role: string; content: string }> = [
    { role: 'system', content: system },
    { role: 'user', content: user },
  ];
  if (correction) {
    messages.push({ role: 'user', content: correction });
  }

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
          response_format: { type: 'json_object' },
        }),
      },
      config.timeoutMs,
      fetchImpl,
    );

    const latencyMs = Date.now() - started;
    if (!response.ok) {
      return {
        ok: false,
        provider: 'groq',
        model,
        error: `groq_http_${response.status}`,
        latencyMs,
      };
    }

    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const text = data.choices?.[0]?.message?.content?.trim();
    if (!text) {
      return {
        ok: false,
        provider: 'groq',
        model,
        error: 'groq_empty',
        latencyMs,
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
    return {
      ok: false,
      provider: 'groq',
      model,
      error: name === 'AbortError' ? 'groq_timeout' : 'groq_network',
      latencyMs: Date.now() - started,
    };
  }
}

/**
 * Create an LLM client. Empty keys → completeJson returns ok:false / provider none
 * without making network calls (graceful skip).
 */
export function createLlmClient(config: LlmConfig): LlmClient {
  const hasGemini = config.geminiApiKey.trim().length > 0;
  const hasGroq = config.groqApiKey.trim().length > 0;

  return {
    async completeJson({ system, user, correction }) {
      if (!hasGemini && !hasGroq) {
        return {
          ok: false,
          provider: 'none',
          model: null,
          error: 'llm_keys_absent',
          latencyMs: 0,
        };
      }

      if (hasGemini) {
        const gemini = await callGemini(config, system, user, correction);
        if (gemini.ok) return gemini;
        // Failover on timeout / 429 / 5xx / network; also try Groq on other Gemini errors.
        if (hasGroq) {
          return callGroq(config, system, user, correction);
        }
        return gemini;
      }

      return callGroq(config, system, user, correction);
    },
  };
}

export { DEFAULT_GEMINI_MODEL, DEFAULT_GROQ_MODEL };
