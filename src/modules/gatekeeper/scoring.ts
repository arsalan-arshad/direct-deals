/**
 * Post-checks: hard rules, band clamp (docs/GATEKEEPER_SCREENING.md §5).
 */
import {
  clampScoreToBand,
  recommendationForScore,
  type BandRecommendation,
  type ParsedScreeningResult,
} from './schema';
import type { DeterministicChecks, ScreeningFlag, ScreeningResult } from './types';

export type PostCheckOutcome = {
  result: ScreeningResult;
  adjusted: boolean;
};

function uniqueFlags(flags: ScreeningFlag[]): ScreeningFlag[] {
  return [...new Set(flags)];
}

function hasMassOutreachSignals(result: ParsedScreeningResult): boolean {
  return (
    result.flags.includes('mass_outreach') ||
    /mass outreach|reply yes|get paid collaborations|1000s of influencers/i.test(
      `${result.summary} ${result.internal_notes}`,
    )
  );
}

/**
 * Apply hard rules after Zod validation. Never invents a pass when checks fail.
 */
export function applyPostChecks(
  parsed: ParsedScreeningResult,
  deterministic: DeterministicChecks,
): PostCheckOutcome {
  let score = parsed.score;
  let recommendation: BandRecommendation = parsed.recommendation;
  let adjusted = false;
  const flags = uniqueFlags([...parsed.flags]);

  // Sync flags from deterministic checks.
  if (deterministic.noGoMatch.result === 'fail') {
    if (!flags.includes('no_go_conflict')) flags.push('no_go_conflict');
  }
  if (deterministic.budgetFit === 'fail') {
    if (!flags.includes('budget_below_package')) flags.push('budget_below_package');
  }
  if (deterministic.budgetFit === 'unknown') {
    if (!flags.includes('budget_unknown')) flags.push('budget_unknown');
  }
  if (deterministic.websiteReachable === 'fail') {
    if (!flags.includes('website_unreachable')) flags.push('website_unreachable');
  }
  if (deterministic.websiteParked === 'warn') {
    if (!flags.includes('website_parked')) flags.push('website_parked');
  }
  if (deterministic.emailDomainMatch === 'warn') {
    if (!flags.includes('email_domain_mismatch')) flags.push('email_domain_mismatch');
  }
  if (deterministic.freeMail === 'warn') {
    if (!flags.includes('free_mail_contact')) flags.push('free_mail_contact');
  }

  // Hard rule: no-go conflict caps at weak (≤ 49).
  if (
    deterministic.noGoMatch.result === 'fail' ||
    flags.includes('no_go_conflict') ||
    parsed.checks.no_go_conflict.result === 'fail'
  ) {
    if (score > 49 || recommendation === 'strong' || recommendation === 'possible') {
      score = Math.min(score, 49);
      recommendation = 'weak';
      adjusted = true;
    }
    // Ensure check object reflects fail + categories.
    parsed = {
      ...parsed,
      checks: {
        ...parsed.checks,
        no_go_conflict: {
          result: 'fail',
          categories:
            parsed.checks.no_go_conflict.categories.length > 0
              ? parsed.checks.no_go_conflict.categories
              : deterministic.noGoMatch.categories,
        },
      },
    };
  }

  // Hard rule: clear spam → spam_suspected 0–24.
  // But a real brand with an honest ask must never be spam_suspected.
  const looksRealBrand =
    deterministic.websiteReachable === 'pass' &&
    deterministic.websiteParked !== 'warn';

  if (recommendation === 'spam_suspected' && looksRealBrand) {
    // Downgrade spam_suspected → weak for real brands with poor fit.
    recommendation = 'weak';
    score = clampScoreToBand('weak', Math.max(score, 25));
    adjusted = true;
  } else if (hasMassOutreachSignals(parsed) && !looksRealBrand) {
    if (recommendation !== 'spam_suspected' || score > 24) {
      recommendation = 'spam_suspected';
      score = Math.min(score, 24);
      adjusted = true;
    }
  }

  // Band consistency: clamp score into recommendation band.
  const bandScore = clampScoreToBand(recommendation, score);
  if (bandScore !== score) {
    score = bandScore;
    adjusted = true;
  }

  // If recommendation disagrees with score band after clamps, prefer recommendation.
  const expected = recommendationForScore(score);
  if (expected !== recommendation) {
    score = clampScoreToBand(recommendation, score);
    adjusted = true;
  }

  const result: ScreeningResult = {
    ...parsed,
    score,
    recommendation,
    flags: uniqueFlags(flags),
    clarifying_questions: parsed.clarifying_questions.slice(0, 2),
  };

  return { result, adjusted };
}

/** Build a needs_review placeholder when LLM fails. */
export function needsReviewFallback(
  deterministic: DeterministicChecks,
  reason: string,
): ScreeningResult {
  const flags: ScreeningFlag[] = [];
  if (deterministic.noGoMatch.result === 'fail') flags.push('no_go_conflict');
  if (deterministic.budgetFit === 'fail') flags.push('budget_below_package');
  if (deterministic.websiteReachable === 'fail') flags.push('website_unreachable');

  return {
    score: 0,
    recommendation: 'weak', // placeholder; outcome uses needs_review
    summary: 'Screening unavailable',
    parts: {
      brand_legitimacy: 0,
      fit_with_creator: 0,
      budget_fit: 0,
      brief_clarity: 0,
    },
    checks: {
      brand_legitimacy: {
        result: deterministic.websiteReachable,
        notes: 'LLM unavailable; deterministic checks only.',
      },
      budget_fit: {
        result: deterministic.budgetFit,
        notes: 'LLM unavailable.',
      },
      no_go_conflict: {
        result: deterministic.noGoMatch.result === 'fail' ? 'fail' : 'pass',
        categories: deterministic.noGoMatch.categories,
      },
    },
    clarifying_questions: [],
    flags,
    internal_notes: reason.slice(0, 500),
  };
}
