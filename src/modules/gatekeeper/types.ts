/**
 * Gatekeeper screening types (docs/GATEKEEPER_SCREENING.md).
 * Domain module: no Next.js imports.
 */

import type { LlmProviderFailure, ScreeningErrorDetail } from './llm-errors';

export type { LlmProviderFailure, ScreeningErrorDetail };

export type CheckResult = 'pass' | 'warn' | 'fail' | 'unknown';

export type Recommendation =
  | 'strong'
  | 'possible'
  | 'weak'
  | 'spam_suspected'
  | 'needs_review';

export type ScreeningFlag =
  | 'no_go_conflict'
  | 'budget_below_package'
  | 'budget_unknown'
  | 'website_unreachable'
  | 'website_parked'
  | 'email_domain_mismatch'
  | 'free_mail_contact'
  | 'mass_outreach'
  | 'prompt_injection_attempt';

export type ScreeningInput = {
  brief: {
    brandName: string;
    brandWebsiteUrl: string;
    contactEmailDomain: string;
    packageTitle: string | null;
    campaignStart: string | null;
    campaignEnd: string | null;
    campaignFlexible: boolean;
    budgetRangeLabel: string;
    productUrl: string | null;
    message: string | null;
  };
  creator: {
    displayName: string;
    bookMeFor: string[];
    noGoCategories: Array<{ slug: string; label: string; keywords: string[] }>;
    packageBudgetFloor: { amountMinor: number; currency: string } | null;
  };
  clarifications: Array<{ question: string; answer: string | null }>;
  allowClarifyingQuestions: boolean;
};

export type DeterministicChecks = {
  websiteReachable: CheckResult;
  websiteParked: CheckResult;
  emailDomainMatch: CheckResult;
  freeMail: CheckResult;
  noGoMatch: { result: 'pass' | 'fail'; categories: string[] };
  budgetFit: CheckResult;
};

export type ScreeningParts = {
  brand_legitimacy: number;
  fit_with_creator: number;
  budget_fit: number;
  brief_clarity: number;
};

export type ScreeningResult = {
  score: number;
  recommendation: Exclude<Recommendation, 'needs_review'>;
  summary: string;
  parts: ScreeningParts;
  checks: {
    brand_legitimacy: { result: CheckResult; notes: string };
    budget_fit: { result: CheckResult; notes: string };
    no_go_conflict: {
      result: 'pass' | 'fail' | 'unknown';
      categories: string[];
    };
  };
  clarifying_questions: string[];
  flags: ScreeningFlag[];
  internal_notes: string;
};

export type ScreeningOutcome = {
  promptVersion: string;
  provider: 'gemini' | 'groq' | 'none';
  model: string | null;
  deterministic: DeterministicChecks;
  result: ScreeningResult | null;
  finalScore: number | null;
  finalRecommendation: Recommendation;
  finalSummary: string;
  schemaValid: boolean;
  adjusted: boolean;
  clarifyingQuestions: string[];
  latencyMs: number;
  /** Serialized ScreeningErrorDetail JSON, or legacy plain code. */
  error: string | null;
  /** Parsed structured failure (admin UI); null when screening succeeded. */
  errorDetail: ScreeningErrorDetail | null;
  cacheHit: boolean;
};

export type LlmJsonResponse =
  | {
      ok: true;
      provider: 'gemini' | 'groq';
      model: string;
      text: string;
      latencyMs: number;
    }
  | {
      ok: false;
      provider: 'gemini' | 'groq' | 'none';
      model: string | null;
      error: string;
      latencyMs: number;
      providerFailures?: LlmProviderFailure[];
    };

export type LlmClient = {
  completeJson: (input: {
    system: string;
    user: string;
    correction?: string;
    /**
     * When set, ask the provider for structured JSON matching this schema
     * (Gemini responseJsonSchema; Groq json_schema when supported).
     */
    responseSchema?: Record<string, unknown>;
  }) => Promise<LlmJsonResponse>;
};

export type GatekeeperLogger = {
  info: (event: string, meta?: Record<string, unknown>) => void;
  warn: (event: string, meta?: Record<string, unknown>) => void;
};

export type ScreenBriefDeps = {
  llm: LlmClient;
  fetchWebsite?: typeof fetch;
  now?: () => Date;
  logger?: GatekeeperLogger;
  promptVersion?: string;
  websiteCheckTimeoutMs?: number;
  /** Optional 24h cache keyed by hash(input JSON + prompt version). */
  cache?: {
    get: (key: string) => ScreeningOutcome | undefined;
    set: (key: string, value: ScreeningOutcome) => void;
  };
};
