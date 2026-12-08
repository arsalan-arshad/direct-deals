/**
 * Structured LLM / screening failure reasons (safe for admin UI + DB).
 * Never includes API keys, prompts, or brief text.
 */

export type LlmFailureKind =
  | 'keys_absent'
  | 'auth'
  | 'model'
  | 'rate_limit'
  | 'timeout'
  | 'network'
  | 'http'
  | 'empty'
  | 'parse'
  | 'schema'
  | 'unknown';

export type LlmProviderFailure = {
  provider: 'gemini' | 'groq' | 'none';
  code: string;
  message: string;
  kind: LlmFailureKind;
  model: string | null;
  httpStatus?: number;
  at: string;
};

export type ScreeningErrorDetail = {
  code: string;
  message: string;
  at: string;
  providers: LlmProviderFailure[];
};

/** Module-level last failure (process-local; Railway single instance is enough for MVP). */
let lastLlmFailure: {
  at: string;
  summary: string;
  providers: LlmProviderFailure[];
} | null = null;

/** Last successful screening/provider call (excludes health probes that opt out). */
let lastLlmSuccess: {
  at: string;
  provider: string;
  model: string | null;
} | null = null;

export function recordLlmFailure(failures: LlmProviderFailure[]): void {
  if (failures.length === 0) return;
  const summary = formatProviderFailuresForAdmin(failures);
  lastLlmFailure = {
    at: failures[failures.length - 1]?.at ?? new Date().toISOString(),
    summary,
    providers: failures,
  };
}

export function recordLlmSuccess(input: {
  provider: string;
  model: string | null;
  at?: string;
}): void {
  lastLlmSuccess = {
    at: input.at ?? new Date().toISOString(),
    provider: input.provider,
    model: input.model,
  };
}

export function getLastLlmFailure(): {
  at: string;
  summary: string;
} | null {
  if (!lastLlmFailure) return null;
  return { at: lastLlmFailure.at, summary: lastLlmFailure.summary };
}

export function getLastLlmSuccess(): {
  at: string;
  provider: string;
  model: string | null;
} | null {
  return lastLlmSuccess;
}

/** Test helper. */
export function clearLastLlmFailureForTests(): void {
  lastLlmFailure = null;
  lastLlmSuccess = null;
}

export function classifyHttpFailure(
  provider: 'gemini' | 'groq',
  status: number,
  bodySnippet: string,
): Pick<LlmProviderFailure, 'code' | 'message' | 'kind' | 'httpStatus'> {
  const snippet = sanitizeProviderMessage(bodySnippet);
  if (status === 401 || status === 403) {
    return {
      code: `${provider}_http_${status}`,
      message: snippet || `HTTP ${status} (auth)`,
      kind: 'auth',
      httpStatus: status,
    };
  }
  if (status === 404) {
    return {
      code: `${provider}_http_404`,
      message: snippet || 'Model not found or retired',
      kind: 'model',
      httpStatus: 404,
    };
  }
  if (status === 429) {
    return {
      code: `${provider}_http_429`,
      message: snippet || 'Rate limited',
      kind: 'rate_limit',
      httpStatus: 429,
    };
  }
  return {
    code: `${provider}_http_${status}`,
    message: snippet || `HTTP ${status}`,
    kind: 'http',
    httpStatus: status,
  };
}

/** Strip secrets / long dumps from provider error bodies. */
export function sanitizeProviderMessage(raw: string): string {
  let text = raw.replace(/\s+/g, ' ').trim();
  // Redact anything that looks like an API key fragment.
  text = text.replace(/key[=:]\s*["']?[A-Za-z0-9_\-]{8,}/gi, 'key=[redacted]');
  text = text.replace(/AIza[A-Za-z0-9_\-]{10,}/g, '[redacted]');
  text = text.replace(/gsk_[A-Za-z0-9]{10,}/g, '[redacted]');
  if (text.length > 180) text = `${text.slice(0, 177)}…`;
  return text;
}

export function formatProviderFailuresForAdmin(
  failures: LlmProviderFailure[],
): string {
  if (failures.length === 0) return 'Screening unavailable';
  return failures
    .map((f) => {
      const label = f.provider === 'none' ? 'LLM' : titleCase(f.provider);
      if (f.kind === 'keys_absent') return `${label}: key absent`;
      if (f.httpStatus != null) {
        return `${label}: ${f.httpStatus} ${shortMsg(f.message)}`;
      }
      return `${label}: ${shortMsg(f.message || f.code)}`;
    })
    .join('; ');
}

function titleCase(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function shortMsg(msg: string): string {
  const t = msg.trim();
  if (t.length <= 80) return t;
  return `${t.slice(0, 77)}…`;
}

export function serializeScreeningError(detail: ScreeningErrorDetail): string {
  return JSON.stringify(detail);
}

export function parseScreeningError(
  raw: string | null | undefined,
): ScreeningErrorDetail | null {
  if (!raw?.trim()) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (
      parsed &&
      typeof parsed === 'object' &&
      'code' in parsed &&
      'message' in parsed &&
      typeof (parsed as ScreeningErrorDetail).code === 'string' &&
      typeof (parsed as ScreeningErrorDetail).message === 'string'
    ) {
      const detail = parsed as ScreeningErrorDetail;
      return {
        code: detail.code,
        message: detail.message,
        at: typeof detail.at === 'string' ? detail.at : '',
        providers: Array.isArray(detail.providers) ? detail.providers : [],
      };
    }
  } catch {
    // Legacy plain-text error codes (e.g. llm_keys_absent).
  }
  return {
    code: raw.slice(0, 80),
    message: raw.slice(0, 200),
    at: '',
    providers: [],
  };
}

export function adminReasonFromStoredError(
  raw: string | null | undefined,
): string | null {
  const detail = parseScreeningError(raw);
  if (!detail) return null;
  if (detail.providers.length > 0) {
    return formatProviderFailuresForAdmin(detail.providers);
  }
  return detail.message || detail.code || null;
}

export function buildScreeningErrorFromFailures(
  failures: LlmProviderFailure[],
  fallbackCode = 'llm_unavailable',
): ScreeningErrorDetail {
  const at = new Date().toISOString();
  const message = formatProviderFailuresForAdmin(failures);
  return {
    code: failures[0]?.code ?? fallbackCode,
    message,
    at,
    providers: failures.map((f) => ({ ...f, at: f.at || at })),
  };
}
