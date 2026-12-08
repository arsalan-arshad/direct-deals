/**
 * LLM config status for admin overview / health (no keys exposed).
 */
import { getLastLlmFailure } from './llm-errors';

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
  return {
    providers: { gemini, groq },
    models: {
      gemini: input.geminiModel,
      groq: input.groqModel,
    },
    anyKeyPresent: gemini === 'present' || groq === 'present',
    lastFailureAt: last?.at ?? null,
    lastFailureSummary: last?.summary ?? null,
  };
}
