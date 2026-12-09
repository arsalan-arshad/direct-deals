/**
 * Public Gatekeeper API: screenBrief(input, deps).
 * Never sends email, never writes decisions or changes brief_status.
 */
import { createHash } from 'node:crypto';

import { buildScreeningUserMessage } from './build-prompt';
import { createMemoryScreeningCache, hashScreeningCacheKey } from './cache';
import { runDeterministicChecks } from './deterministic/run-checks';
import { createLlmClient } from './llm';
import {
  buildScreeningErrorFromFailures,
  recordLlmFailure,
  serializeScreeningError,
  type LlmProviderFailure,
} from './llm-errors';
import { correctionMessage, loadScreeningSystemPrompt } from './prompts/load';
import {
  screeningResultSchema,
  zodErrorSummary,
} from './schema';
import { screeningResultJsonSchema } from './schema-json';
import { applyPostChecks, needsReviewFallback } from './scoring';
import type {
  ScreenBriefDeps,
  ScreeningInput,
  ScreeningOutcome,
} from './types';
import { DEFAULT_SCREENING_PROMPT_VERSION } from './version';

export type { ScreeningInput, ScreeningOutcome, ScreenBriefDeps } from './types';
export type { DeterministicChecks, Recommendation, ScreeningResult } from './types';
export { createLlmClient, DEFAULT_GEMINI_MODEL, DEFAULT_GROQ_MODEL } from './llm';
export { createMemoryScreeningCache, hashScreeningCacheKey } from './cache';
export { screeningResultSchema, BANDS } from './schema';
export {
  SCREENING_RESULT_EXAMPLE,
  screeningResultJsonSchema,
  screeningResultSchemaPromptBlock,
} from './schema-json';
export { applyPostChecks, needsReviewFallback } from './scoring';
export { runDeterministicChecks } from './deterministic/run-checks';
export { matchNoGoCategories } from './deterministic/no-go-match';
export { checkBudgetFit } from './deterministic/budget-fit';
export {
  checkEmailDomainMatch,
  checkFreeMail,
  isFreeMailDomain,
  registrableDomain,
} from './deterministic/email-domain';
export { checkWebsite, isBlockedIp } from './deterministic/website-check';
export { DEFAULT_SCREENING_PROMPT_VERSION } from './version';
export {
  adminReasonFromStoredError,
  formatProviderFailuresForAdmin,
  getLastLlmFailure,
  getLastLlmSuccess,
  parseScreeningError,
  type LlmProviderFailure,
  type ScreeningErrorDetail,
} from './llm-errors';
export {
  getLlmConfigStatus,
  isFailureOlderThanSuccess,
  mergeLlmConfigStatus,
} from './llm-status';
export type { LlmConfigStatus } from './llm-status';

export type ScreenBriefOptions = ScreenBriefDeps & {
  /** Numeric budget bounds for deterministic budget_fit (not sent to LLM as numbers beyond floor). */
  budgetRangeMaxMinor?: number | null;
  budgetRangeCurrency?: string | null;
};

function parseJsonLoose(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    // Try to extract first JSON object.
    const start = text.indexOf('{');
    const end = text.lastIndexOf('}');
    if (start >= 0 && end > start) {
      return JSON.parse(text.slice(start, end + 1)) as unknown;
    }
    throw new Error('invalid_json');
  }
}

type ParseAttempt =
  | { success: true; data: ReturnType<typeof screeningResultSchema.parse> }
  | { success: false; validationSummary: string };

function tryParseScreeningResult(
  text: string,
  logger: { warn: (event: string, meta?: Record<string, unknown>) => void },
  cacheKey: string,
): ParseAttempt {
  try {
    const parsed = screeningResultSchema.safeParse(parseJsonLoose(text));
    if (parsed.success) return { success: true, data: parsed.data };
    const validationSummary = zodErrorSummary(parsed.error);
    logger.warn('screening_schema_invalid_attempt', {
      inputHash: cacheKey.slice(0, 12),
      validationError: validationSummary,
      rawResponseLength: text.length,
    });
    return { success: false, validationSummary };
  } catch {
    logger.warn('screening_json_parse_failed', {
      inputHash: cacheKey.slice(0, 12),
      rawResponseLength: text.length,
    });
    return { success: false, validationSummary: 'invalid_json' };
  }
}

function noopLogger() {
  return {
    info: () => undefined,
    warn: () => undefined,
  };
}

function outcomeFromLlmFailure(input: {
  promptVersion: string;
  provider: ScreeningOutcome['provider'];
  model: string | null;
  deterministic: ScreeningOutcome['deterministic'];
  failures: LlmProviderFailure[];
  legacyError: string;
  started: number;
}): ScreeningOutcome {
  const detail =
    input.failures.length > 0
      ? buildScreeningErrorFromFailures(input.failures, input.legacyError)
      : buildScreeningErrorFromFailures(
          [
            {
              provider: 'none',
              model: null,
              code: input.legacyError,
              message: input.legacyError,
              kind: 'unknown',
              at: new Date().toISOString(),
            },
          ],
          input.legacyError,
        );
  const fallback = needsReviewFallback(input.deterministic, detail.message);
  return {
    promptVersion: input.promptVersion,
    provider: input.provider,
    model: input.model,
    deterministic: input.deterministic,
    result: null,
    finalScore: null,
    finalRecommendation: 'needs_review',
    finalSummary: fallback.summary,
    schemaValid: false,
    adjusted: false,
    clarifyingQuestions: [],
    latencyMs: Date.now() - input.started,
    error: serializeScreeningError(detail),
    errorDetail: detail,
    cacheHit: false,
  };
}

/**
 * Screen a brand brief: deterministic checks → LLM → Zod → one correction → post-checks.
 * On any LLM/schema failure: finalRecommendation = needs_review (never silently pass).
 */
export async function screenBrief(
  input: ScreeningInput,
  deps: ScreenBriefOptions,
): Promise<ScreeningOutcome> {
  const started = Date.now();
  const promptVersion = deps.promptVersion ?? DEFAULT_SCREENING_PROMPT_VERSION;
  const logger = deps.logger ?? noopLogger();
  const cache = deps.cache;

  const deterministic = await runDeterministicChecks(input, {
    budgetRangeMaxMinor: deps.budgetRangeMaxMinor,
    budgetRangeCurrency: deps.budgetRangeCurrency,
    fetchWebsite: deps.fetchWebsite,
    websiteCheckTimeoutMs: deps.websiteCheckTimeoutMs,
  });

  const userMessage = buildScreeningUserMessage(input, deterministic, promptVersion);
  const cacheKey = hashScreeningCacheKey(userMessage, promptVersion);

  if (cache) {
    const hit = cache.get(cacheKey);
    if (hit) {
      logger.info('screening_cache_hit', {
        promptVersion,
        inputHash: cacheKey.slice(0, 12),
      });
      return { ...hit, cacheHit: true };
    }
  }

  const system = loadScreeningSystemPrompt();
  const responseSchema = screeningResultJsonSchema();
  let provider: ScreeningOutcome['provider'] = 'none';
  let model: string | null = null;
  let schemaValid = false;
  let adjusted = false;

  // First LLM attempt (structured output when the provider supports it)
  let llmResponse = await deps.llm.completeJson({
    system,
    user: userMessage,
    responseSchema,
  });
  provider = llmResponse.provider;
  model = llmResponse.ok ? llmResponse.model : llmResponse.model;

  if (!llmResponse.ok) {
    logger.warn('screening_llm_unavailable', {
      error: llmResponse.error,
      provider: llmResponse.provider,
      failures: llmResponse.providerFailures?.map((f) => ({
        provider: f.provider,
        code: f.code,
        kind: f.kind,
        httpStatus: f.httpStatus ?? null,
      })),
      inputHash: cacheKey.slice(0, 12),
    });
    return outcomeFromLlmFailure({
      promptVersion,
      provider,
      model,
      deterministic,
      failures: llmResponse.providerFailures ?? [],
      legacyError: llmResponse.error,
      started,
    });
  }

  let parsed = tryParseScreeningResult(llmResponse.text, logger, cacheKey);

  if (!parsed.success) {
    // One repair retry: validation errors → corrected JSON only.
    const zodSummary = parsed.validationSummary;
    const correction = correctionMessage(zodSummary);
    llmResponse = await deps.llm.completeJson({
      system,
      user: userMessage,
      correction,
      responseSchema,
    });
    provider = llmResponse.provider;
    model = llmResponse.ok ? llmResponse.model : llmResponse.model;

    if (!llmResponse.ok) {
      return outcomeFromLlmFailure({
        promptVersion,
        provider,
        model,
        deterministic,
        failures: llmResponse.providerFailures ?? [],
        legacyError: llmResponse.error,
        started,
      });
    }

    parsed = tryParseScreeningResult(llmResponse.text, logger, cacheKey);
  }

  if (!parsed.success) {
    const validationSummary = parsed.validationSummary;
    logger.warn('screening_schema_invalid', {
      inputHash: cacheKey.slice(0, 12),
      validationError: validationSummary,
      rawResponseLength: llmResponse.ok ? llmResponse.text.length : 0,
    });
    const schemaFailure: LlmProviderFailure = {
      provider: provider === 'none' ? 'none' : provider,
      model,
      code: 'schema_invalid',
      message: validationSummary,
      kind: 'schema',
      at: new Date().toISOString(),
    };
    recordLlmFailure([schemaFailure]);
    const detail = buildScreeningErrorFromFailures(
      [schemaFailure],
      'schema_invalid',
    );
    const fallback = needsReviewFallback(deterministic, detail.message);
    return {
      promptVersion,
      provider,
      model,
      deterministic,
      result: null,
      finalScore: null,
      finalRecommendation: 'needs_review',
      finalSummary: fallback.summary,
      schemaValid: false,
      adjusted: false,
      clarifyingQuestions: [],
      latencyMs: Date.now() - started,
      error: serializeScreeningError(detail),
      errorDetail: detail,
      cacheHit: false,
    };
  }

  schemaValid = true;
  const post = applyPostChecks(parsed.data, deterministic);
  adjusted = post.adjusted;

  let clarifyingQuestions = post.result.clarifying_questions;
  if (!input.allowClarifyingQuestions) {
    clarifyingQuestions = [];
  } else {
    clarifyingQuestions = clarifyingQuestions.slice(0, 2);
  }

  const outcome: ScreeningOutcome = {
    promptVersion,
    provider,
    model,
    deterministic,
    result: { ...post.result, clarifying_questions: clarifyingQuestions },
    finalScore: post.result.score,
    finalRecommendation: post.result.recommendation,
    finalSummary: post.result.summary,
    schemaValid,
    adjusted,
    clarifyingQuestions,
    latencyMs: Date.now() - started,
    error: null,
    errorDetail: null,
    cacheHit: false,
  };

  logger.info('screening_complete', {
    promptVersion,
    provider,
    model,
    schemaValid,
    recommendation: outcome.finalRecommendation,
    score: outcome.finalScore,
    latencyMs: outcome.latencyMs,
    inputHash: cacheKey.slice(0, 12),
    // Never log brief text or emails — only a short hash of the cache key salt.
    briefIdSalt: createHash('sha256')
      .update(input.brief.brandName)
      .digest('hex')
      .slice(0, 8),
  });

  if (cache) {
    cache.set(cacheKey, outcome);
  }

  return outcome;
}

/** Factory for default in-process LLM + memory cache (used by briefs orchestration). */
export function createDefaultScreeningDeps(config: {
  geminiApiKey: string;
  geminiModel: string;
  groqApiKey: string;
  groqModel: string;
  timeoutMs: number;
  promptVersion?: string;
  websiteCheckTimeoutMs?: number;
}): ScreenBriefOptions {
  return {
    llm: createLlmClient({
      geminiApiKey: config.geminiApiKey,
      geminiModel: config.geminiModel,
      groqApiKey: config.groqApiKey,
      groqModel: config.groqModel,
      timeoutMs: config.timeoutMs,
    }),
    cache: createMemoryScreeningCache(),
    promptVersion: config.promptVersion,
    websiteCheckTimeoutMs: config.websiteCheckTimeoutMs,
    logger: {
      info: (event, meta) => console.info(`[gatekeeper] ${event}`, meta ?? {}),
      warn: (event, meta) => console.warn(`[gatekeeper] ${event}`, meta ?? {}),
    },
  };
}
