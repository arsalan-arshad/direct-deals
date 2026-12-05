/**
 * Run all deterministic checks for a screening input.
 */
import type { DeterministicChecks, ScreeningInput } from '../types';
import { checkBudgetFit } from './budget-fit';
import {
  checkEmailDomainMatch,
  checkFreeMail,
} from './email-domain';
import { matchNoGoCategories } from './no-go-match';
import { checkWebsite } from './website-check';

export type RunDeterministicChecksOptions = {
  /** Optional budget range max/currency from the briefs module (not sent to LLM). */
  budgetRangeMaxMinor?: number | null;
  budgetRangeCurrency?: string | null;
  fetchWebsite?: typeof fetch;
  websiteCheckTimeoutMs?: number;
};

export async function runDeterministicChecks(
  input: ScreeningInput,
  options: RunDeterministicChecksOptions = {},
): Promise<DeterministicChecks> {
  const website = await checkWebsite(input.brief.brandWebsiteUrl, {
    timeoutMs: options.websiteCheckTimeoutMs ?? 5000,
    fetchImpl: options.fetchWebsite,
  });

  const noGo = matchNoGoCategories(
    {
      brandName: input.brief.brandName,
      brandWebsiteUrl: input.brief.brandWebsiteUrl,
      productUrl: input.brief.productUrl,
      message: input.brief.message,
    },
    input.creator.noGoCategories,
  );

  const budgetFit = checkBudgetFit({
    rangeMaxMinor: options.budgetRangeMaxMinor ?? null,
    rangeCurrency: options.budgetRangeCurrency ?? null,
    packageFloor: input.creator.packageBudgetFloor,
  });

  return {
    websiteReachable: website.reachable,
    websiteParked: website.parked,
    emailDomainMatch: checkEmailDomainMatch(
      input.brief.contactEmailDomain,
      input.brief.brandWebsiteUrl,
    ),
    freeMail: checkFreeMail(input.brief.contactEmailDomain),
    noGoMatch: noGo,
    budgetFit,
  };
}

/** Snake_case shape for the LLM user payload. */
export function deterministicChecksForPrompt(checks: DeterministicChecks) {
  return {
    website_reachable: checks.websiteReachable,
    website_parked: checks.websiteParked,
    email_domain_match: checks.emailDomainMatch,
    free_mail: checks.freeMail,
    no_go_match: {
      result: checks.noGoMatch.result,
      categories: checks.noGoMatch.categories,
    },
    budget_fit: checks.budgetFit,
  };
}
