/**
 * Screening system prompt + correction message.
 * Prompt text lives in screening-system.ts (kept in sync with screening.system.md).
 * Output schema block is generated from Zod so it cannot drift.
 */
import { screeningResultSchemaPromptBlock } from '../schema-json';

import { SCREENING_SYSTEM_PROMPT } from './screening-system';

export function loadScreeningSystemPrompt(): string {
  return `${SCREENING_SYSTEM_PROMPT.trim()}\n\n${screeningResultSchemaPromptBlock()}`;
}

export function correctionMessage(zodErrorSummary: string): string {
  return `Your previous response was invalid: ${zodErrorSummary}.
Return ONLY corrected JSON that matches the output schema (every key under parts and checks).
The recommendation must match its score band. parts must sum to within 3 of score.
Do not add any text outside the JSON.`;
}
