/**
 * Screening system prompt + correction message.
 * Prompt text lives in screening-system.ts (kept in sync with screening.system.md).
 */
import { SCREENING_SYSTEM_PROMPT } from './screening-system';

export function loadScreeningSystemPrompt(): string {
  return SCREENING_SYSTEM_PROMPT;
}

export function correctionMessage(zodErrorSummary: string): string {
  return `Your previous response was invalid: ${zodErrorSummary}.
Return ONLY valid JSON that matches the output schema. The recommendation must match
its score band. Do not add any text outside the JSON.`;
}
