/**
 * Build the screening user message JSON (docs/GATEKEEPER_SCREENING.md §6.2).
 */
import { deterministicChecksForPrompt } from './deterministic/run-checks';
import type { DeterministicChecks, ScreeningInput } from './types';

export function buildScreeningUserPayload(
  input: ScreeningInput,
  checks: DeterministicChecks,
  promptVersion: string,
): Record<string, unknown> {
  const creator: Record<string, unknown> = {
    display_name: input.creator.displayName,
    book_me_for: input.creator.bookMeFor,
    no_go_categories: input.creator.noGoCategories.map((c) => ({
      slug: c.slug,
      label: c.label,
      keywords: c.keywords,
    })),
  };
  if (input.creator.packageBudgetFloor) {
    creator.package_budget_floor = {
      amount_minor: input.creator.packageBudgetFloor.amountMinor,
      currency: input.creator.packageBudgetFloor.currency,
    };
  }

  return {
    task: 'Screen a brand brief for a creator.',
    brief: {
      brand_name: input.brief.brandName,
      brand_website_url: input.brief.brandWebsiteUrl,
      contact_email_domain: input.brief.contactEmailDomain,
      package_title: input.brief.packageTitle,
      campaign_start: input.brief.campaignStart,
      campaign_end: input.brief.campaignEnd,
      campaign_flexible: input.brief.campaignFlexible,
      budget_range_label: input.brief.budgetRangeLabel,
      product_url: input.brief.productUrl,
      message: input.brief.message,
    },
    creator,
    deterministic_checks: deterministicChecksForPrompt(checks),
    clarifications: input.clarifications.map((c) => ({
      question: c.question,
      answer: c.answer,
    })),
    allow_clarifying_questions: input.allowClarifyingQuestions,
    prompt_version: promptVersion,
  };
}

export function buildScreeningUserMessage(
  input: ScreeningInput,
  checks: DeterministicChecks,
  promptVersion: string,
): string {
  return JSON.stringify(buildScreeningUserPayload(input, checks, promptVersion));
}
