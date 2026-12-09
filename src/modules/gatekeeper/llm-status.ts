/**
 * LLM config status for admin overview / health (no keys exposed).
 * Process-local last failure/success; callers may merge DB-backed values after deploy.
 */
import { getLastLlmFailure, getLastLlmSuccess } from './llm-errors';

export type LlmConfigStatus = {
  providers: {
    gemini: 'present' | 'absent';
    groq: 'present' | 'absent';
  };
  models: {
    gemini: string;
    groq: string;
  };
  anyKeyPresent: boolean;
  lastFailureAt: string | null;
  lastFailureSummary: string | null;
  /** Where lastFailure* came from (process memory or screening history). */
  lastFailureSource: 'memory' | 'database' | null;
  /**
   * True when the shown failure is older than the last success
   * (resolved / historical, not the current outage).
   */
  lastFailureResolved: boolean;
  lastSuccessAt: string | null;
  lastSuccessSummary: string | null;
  /** Where lastSuccess* came from. */
  lastSuccessSource: 'memory' | 'database' | null;
};

export function getLlmConfigStatus(input: {
  geminiApiKey: string;
  groqApiKey: string;
  geminiModel: string;
  groqModel: string;
}): LlmConfigStatus {
  const gemini = input.geminiApiKey.trim().length > 0 ? 'present' : 'absent';
  const groq = input.groqApiKey.trim().length > 0 ? 'present' : 'absent';
  const last = getLastLlmFailure();
  const success = getLastLlmSuccess();
  const lastSuccessAt = success?.at ?? null;
  const lastFailureAt = last?.at ?? null;
  return {
    providers: { gemini, groq },
    models: {
      gemini: input.geminiModel,
      groq: input.groqModel,
    },
    anyKeyPresent: gemini === 'present' || groq === 'present',
    lastFailureAt,
    lastFailureSummary: last?.summary ?? null,
    lastFailureSource: last ? 'memory' : null,
    lastFailureResolved: isFailureOlderThanSuccess(lastFailureAt, lastSuccessAt),
    lastSuccessAt,
    lastSuccessSummary: success
      ? `${success.provider}${success.model ? ` (${success.model})` : ''}`
      : null,
    lastSuccessSource: success ? 'memory' : null,
  };
}

export function isFailureOlderThanSuccess(
  failureAt: string | null | undefined,
  successAt: string | null | undefined,
): boolean {
  if (!failureAt || !successAt) return false;
  const failMs = Date.parse(failureAt);
  const okMs = Date.parse(successAt);
  if (Number.isNaN(failMs) || Number.isNaN(okMs)) return false;
  return failMs < okMs;
}

/**
 * Prefer in-process failure/success; fill gaps from screening history so status
 * survives deploys (in-memory counters reset).
 */
export function mergeLlmConfigStatus(
  base: LlmConfigStatus,
  db: {
    failure?: { at: string; summary: string } | null;
    success?: { at: string; summary: string } | null;
  } | null | undefined,
): LlmConfigStatus {
  let next: LlmConfigStatus = { ...base };

  if (!base.lastFailureAt && db?.failure) {
    next = {
      ...next,
      lastFailureAt: db.failure.at,
      lastFailureSummary: db.failure.summary,
      lastFailureSource: 'database',
    };
  }

  if (!base.lastSuccessAt && db?.success) {
    next = {
      ...next,
      lastSuccessAt: db.success.at,
      lastSuccessSummary: db.success.summary,
      lastSuccessSource: 'database',
    };
  }

  next = {
    ...next,
    lastFailureResolved: isFailureOlderThanSuccess(
      next.lastFailureAt,
      next.lastSuccessAt,
    ),
  };

  return next;
}
