/**
 * JSON Schema + prompt shape derived from screeningResultSchema.
 * Single source of truth so prompts / Gemini / Groq cannot drift from Zod.
 */
import { z } from 'zod';

import { screeningResultSchema } from './schema';

/** Compact example that satisfies screeningResultSchema (for prompts). */
export const SCREENING_RESULT_EXAMPLE = {
  score: 82,
  recommendation: 'strong',
  summary: 'Serious, fits, budget OK',
  parts: {
    brand_legitimacy: 27,
    fit_with_creator: 22,
    budget_fit: 18,
    brief_clarity: 15,
  },
  checks: {
    brand_legitimacy: {
      result: 'pass',
      notes: 'Website reachable; email domain matches.',
    },
    budget_fit: {
      result: 'pass',
      notes: 'Budget range meets the package floor.',
    },
    no_go_conflict: { result: 'pass', categories: [] as string[] },
  },
  clarifying_questions: [] as string[],
  flags: [] as string[],
  internal_notes: 'Clear campaign brief with dates and product link.',
} as const;

export type ScreeningResultJsonSchema = Record<string, unknown>;

/**
 * JSON Schema object for structured output APIs (Gemini responseJsonSchema,
 * Groq json_schema). Strips `$schema` which some providers reject.
 */
export function screeningResultJsonSchema(): ScreeningResultJsonSchema {
  const raw = z.toJSONSchema(screeningResultSchema) as Record<string, unknown>;
  // Providers reject the draft `$schema` meta key.
  delete raw.$schema;
  return raw;
}

/** Human-readable output contract appended to the system prompt. */
export function screeningResultSchemaPromptBlock(): string {
  const schema = screeningResultJsonSchema();
  return [
    '## Output JSON schema (required — every key)',
    'Return a single JSON object. No markdown fences. Types and enums must match:',
    '```json',
    JSON.stringify(schema),
    '```',
    '',
    'Required object keys: score, recommendation, summary, parts, checks,',
    'clarifying_questions, flags, internal_notes.',
    'parts must include integers: brand_legitimacy (0–30), fit_with_creator (0–25),',
    'budget_fit (0–25), brief_clarity (0–20). Their sum must be within 3 of score.',
    'checks must be objects:',
    '- brand_legitimacy: { result: pass|warn|fail|unknown, notes: string }',
    '- budget_fit: { result: pass|warn|fail|unknown, notes: string }',
    '- no_go_conflict: { result: pass|fail|unknown, categories: string[] }',
    'recommendation bands: strong 75–100, possible 50–74, weak 25–49, spam_suspected 0–24.',
    '',
    'Compact valid example:',
    '```json',
    JSON.stringify(SCREENING_RESULT_EXAMPLE),
    '```',
  ].join('\n');
}
