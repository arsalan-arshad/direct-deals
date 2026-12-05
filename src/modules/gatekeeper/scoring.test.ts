import { describe, expect, it } from 'vitest';

import { applyPostChecks } from './scoring';
import type { DeterministicChecks } from './types';

const baseDeterministic: DeterministicChecks = {
  websiteReachable: 'pass',
  websiteParked: 'pass',
  emailDomainMatch: 'pass',
  freeMail: 'pass',
  noGoMatch: { result: 'pass', categories: [] },
  budgetFit: 'pass',
};

const strongResult = {
  score: 88,
  recommendation: 'strong' as const,
  summary: 'Serious, fits, budget OK',
  parts: {
    brand_legitimacy: 28,
    fit_with_creator: 22,
    budget_fit: 22,
    brief_clarity: 16,
  },
  checks: {
    brand_legitimacy: { result: 'pass' as const, notes: 'ok' },
    budget_fit: { result: 'pass' as const, notes: 'ok' },
    no_go_conflict: { result: 'pass' as const, categories: [] as string[] },
  },
  clarifying_questions: [] as string[],
  flags: [] as [],
  internal_notes: 'ok',
};

describe('applyPostChecks', () => {
  it('caps no-go conflicts at weak', () => {
    const outcome = applyPostChecks(strongResult, {
      ...baseDeterministic,
      noGoMatch: { result: 'fail', categories: ['alcohol'] },
    });
    expect(outcome.result.recommendation).toBe('weak');
    expect(outcome.result.score).toBeLessThanOrEqual(49);
    expect(outcome.result.flags).toContain('no_go_conflict');
    expect(outcome.adjusted).toBe(true);
  });

  it('downgrades spam_suspected for real reachable brands', () => {
    const spam = {
      ...strongResult,
      score: 12,
      recommendation: 'spam_suspected' as const,
      summary: 'Looks like spam',
      parts: {
        brand_legitimacy: 3,
        fit_with_creator: 3,
        budget_fit: 3,
        brief_clarity: 3,
      },
      flags: ['mass_outreach'] as ['mass_outreach'],
    };
    const outcome = applyPostChecks(spam, baseDeterministic);
    expect(outcome.result.recommendation).toBe('weak');
    expect(outcome.result.score).toBeGreaterThanOrEqual(25);
  });

  it('keeps spam_suspected for mass outreach with unreachable site', () => {
    const spam = {
      ...strongResult,
      score: 12,
      recommendation: 'spam_suspected' as const,
      summary: 'Mass outreach template, brand not verifiable',
      parts: {
        brand_legitimacy: 3,
        fit_with_creator: 3,
        budget_fit: 3,
        brief_clarity: 3,
      },
      flags: ['mass_outreach'] as ['mass_outreach'],
      internal_notes: 'Mass outreach template',
    };
    const outcome = applyPostChecks(spam, {
      ...baseDeterministic,
      websiteReachable: 'fail',
    });
    expect(outcome.result.recommendation).toBe('spam_suspected');
    expect(outcome.result.score).toBeLessThanOrEqual(24);
  });
});
