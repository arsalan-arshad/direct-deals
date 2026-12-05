/**
 * Zod schema for LLM screening output (docs/GATEKEEPER_SCREENING.md §7).
 */
import { z } from 'zod';

import type { Recommendation } from './types';

export const checkResultSchema = z.enum(['pass', 'warn', 'fail', 'unknown']);

export const BANDS = {
  spam_suspected: { min: 0, max: 24 },
  weak: { min: 25, max: 49 },
  possible: { min: 50, max: 74 },
  strong: { min: 75, max: 100 },
} as const;

export type BandRecommendation = keyof typeof BANDS;

const PLACEHOLDER_RE = /<[^>\n]+>|\[[^\]]+\]|\{[^}]*\}|\bTBD\b|\bTODO\b/i;

export const screeningFlagSchema = z.enum([
  'no_go_conflict',
  'budget_below_package',
  'budget_unknown',
  'website_unreachable',
  'website_parked',
  'email_domain_mismatch',
  'free_mail_contact',
  'mass_outreach',
  'prompt_injection_attempt',
]);

export const screeningResultSchema = z
  .object({
    score: z.number().int().min(0).max(100),
    recommendation: z.enum(['strong', 'possible', 'weak', 'spam_suspected']),
    summary: z.string().min(1).max(140),
    parts: z.object({
      brand_legitimacy: z.number().int().min(0).max(30),
      fit_with_creator: z.number().int().min(0).max(25),
      budget_fit: z.number().int().min(0).max(25),
      brief_clarity: z.number().int().min(0).max(20),
    }),
    checks: z.object({
      brand_legitimacy: z.object({
        result: checkResultSchema,
        notes: z.string().max(200),
      }),
      budget_fit: z.object({
        result: checkResultSchema,
        notes: z.string().max(200),
      }),
      no_go_conflict: z.object({
        result: z.enum(['pass', 'fail', 'unknown']),
        categories: z.array(z.string()).max(10),
      }),
    }),
    clarifying_questions: z.array(z.string().min(5).max(200)).max(2),
    flags: z.array(screeningFlagSchema),
    internal_notes: z.string().max(500),
  })
  .superRefine((r, ctx) => {
    const band = BANDS[r.recommendation];
    if (r.score < band.min || r.score > band.max) {
      ctx.addIssue({
        code: 'custom',
        path: ['score'],
        message: `${r.recommendation} requires ${band.min}-${band.max}`,
      });
    }
    const sum =
      r.parts.brand_legitimacy +
      r.parts.fit_with_creator +
      r.parts.budget_fit +
      r.parts.brief_clarity;
    if (Math.abs(sum - r.score) > 3) {
      ctx.addIssue({
        code: 'custom',
        path: ['parts'],
        message: `parts sum ${sum} differs from score ${r.score}`,
      });
    }
    if (PLACEHOLDER_RE.test(r.summary)) {
      ctx.addIssue({
        code: 'custom',
        path: ['summary'],
        message: 'summary contains placeholders',
      });
    }
  });

export type ParsedScreeningResult = z.infer<typeof screeningResultSchema>;

export function recommendationForScore(score: number): BandRecommendation {
  if (score <= 24) return 'spam_suspected';
  if (score <= 49) return 'weak';
  if (score <= 74) return 'possible';
  return 'strong';
}

export function clampScoreToBand(
  recommendation: BandRecommendation,
  score: number,
): number {
  const band = BANDS[recommendation];
  return Math.min(band.max, Math.max(band.min, score));
}

export function isBandRecommendation(
  value: Recommendation,
): value is BandRecommendation {
  return value in BANDS;
}

export function zodErrorSummary(error: z.ZodError): string {
  return error.issues
    .slice(0, 5)
    .map((issue) => `${issue.path.join('.') || 'root'}: ${issue.message}`)
    .join('; ');
}
