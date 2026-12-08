/**
 * LLM config status for admin overview / health (no keys exposed).
 * Process-local last failure; callers may merge a DB-backed failure after deploy.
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
  lastSuccessAt: string | null;
  lastSuccessSummary: string | null;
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
  return {
    providers: { gemini, groq },
    models: {
      gemini: input.geminiModel,
      groq: input.groqModel,
    },
    anyKeyPresent: gemini === 'present' || groq === 'present',
    lastFailureAt: last?.at ?? null,
    lastFailureSummary: last?.summary ?? null,
    lastFailureSource: last ? 'memory' : null,
    lastSuccessAt: success?.at ?? null,
    lastSuccessSummary: success
      ? `${success.provider}${success.model ? ` (${success.model})` : ''}`
      : null,
  };
}

/**
 * Prefer in-process failure; otherwise use a DB/history failure so status
 * survives deploys (in-memory counter resets).
 */
export function mergeLlmConfigStatus(
  base: LlmConfigStatus,
  dbFailure: { at: string; summary: string } | null | undefined,
): LlmConfigStatus {
  if (base.lastFailureAt) return base;
  if (!dbFailure) return base;
  return {
    ...base,
    lastFailureAt: dbFailure.at,
    lastFailureSummary: dbFailure.summary,
    lastFailureSource: 'database',
  };
}
