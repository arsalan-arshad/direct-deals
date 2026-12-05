import { describe, expect, it } from 'vitest';

import { screeningResultSchema } from './schema';

const valid = {
  score: 82,
  recommendation: 'strong' as const,
  summary: 'Serious, fits, budget OK',
  parts: {
    brand_legitimacy: 27,
    fit_with_creator: 22,
    budget_fit: 18,
    brief_clarity: 15,
  },
  checks: {
    brand_legitimacy: { result: 'pass' as const, notes: 'Website reachable.' },
    budget_fit: { result: 'pass' as const, notes: 'Meets floor.' },
    no_go_conflict: { result: 'pass' as const, categories: [] },
  },
  clarifying_questions: [] as string[],
  flags: [] as [],
  internal_notes: 'Clear campaign.',
};

describe('screeningResultSchema', () => {
  it('accepts a valid strong result', () => {
    const parsed = screeningResultSchema.safeParse(valid);
    expect(parsed.success).toBe(true);
  });

  it('rejects score outside recommendation band', () => {
    const parsed = screeningResultSchema.safeParse({
      ...valid,
      score: 40,
      recommendation: 'strong',
      parts: {
        brand_legitimacy: 10,
        fit_with_creator: 10,
        budget_fit: 10,
        brief_clarity: 10,
      },
    });
    expect(parsed.success).toBe(false);
  });

  it('rejects parts that disagree with score', () => {
    const parsed = screeningResultSchema.safeParse({
      ...valid,
      score: 82,
      parts: {
        brand_legitimacy: 5,
        fit_with_creator: 5,
        budget_fit: 5,
        brief_clarity: 5,
      },
    });
    expect(parsed.success).toBe(false);
  });

  it('rejects placeholder summary', () => {
    const parsed = screeningResultSchema.safeParse({
      ...valid,
      summary: 'Looks like <brand> TBD',
    });
    expect(parsed.success).toBe(false);
  });
});
