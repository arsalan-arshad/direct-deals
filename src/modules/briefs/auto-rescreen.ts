/**
 * Deferred automatic re-screen when the first submit screening fails because
 * all LLM providers are unavailable. Domain module: no Next.js imports.
 */
import type { Mailer } from '@/src/modules/email/types';
import type { CreatorsDb } from '@/src/modules/creators/load-page-source';

import { runBriefScreening, type RunScreeningConfig } from './screen';

export const AUTO_RESCREEN_DELAYS_MS = [60_000, 120_000] as const;
export const AUTO_RESCREEN_MAX_ATTEMPTS = 2;

export type AutoRescreenLlmConfig = NonNullable<RunScreeningConfig['llmConfig']>;

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** True when screening ended in needs_review due to LLM/provider failure. */
export function shouldQueueAutoRescreen(outcome: {
  finalRecommendation: string;
  provider: string;
  error: string | null;
}): boolean {
  if (outcome.finalRecommendation !== 'needs_review') return false;
  if (outcome.provider !== 'none') return false;
  const err = (outcome.error ?? '').toLowerCase();
  // Structured JSON or legacy code — look for provider / keys / unavailable signals.
  return (
    err.includes('llm_') ||
    err.includes('gemini_') ||
    err.includes('groq_') ||
    err.includes('keys_absent') ||
    err.includes('unavailable') ||
    err.includes('"providers"')
  );
}

/**
 * Wait then re-run screening up to AUTO_RESCREEN_MAX_ATTEMPTS times.
 * Stops early when a run leaves needs_review for a scored outcome (or awaiting answers).
 */
export async function runAutoRescreenAttempts(input: {
  db: CreatorsDb;
  briefId: string;
  llmConfig: AutoRescreenLlmConfig;
  mailer: Mailer;
  pepper: string;
  appOrigin: string;
  sleep?: (ms: number) => Promise<void>;
  delaysMs?: readonly number[];
}): Promise<{ attempts: number; screeningState: string | null }> {
  const sleep = input.sleep ?? defaultSleep;
  const delays = input.delaysMs ?? AUTO_RESCREEN_DELAYS_MS;
  let attempts = 0;
  let screeningState: string | null = null;

  for (const delayMs of delays.slice(0, AUTO_RESCREEN_MAX_ATTEMPTS)) {
    await sleep(delayMs);
    attempts += 1;
    console.info('[gatekeeper:auto-rescreen]', {
      briefId: input.briefId,
      attempt: attempts,
      delayMs,
    });
    try {
      const result = await runBriefScreening({
        db: input.db,
        briefId: input.briefId,
        llmConfig: input.llmConfig,
        mailer: input.mailer,
        pepper: input.pepper,
        appOrigin: input.appOrigin,
        allowClarifyingQuestions: false,
      });
      if (!result.ok) {
        screeningState = null;
        continue;
      }
      screeningState = result.screeningState;
      if (result.screeningState !== 'needs_review') {
        break;
      }
      if (!shouldQueueAutoRescreen(result.outcome)) {
        break;
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'auto_rescreen_failed';
      console.info('[gatekeeper:auto-rescreen]', {
        briefId: input.briefId,
        attempt: attempts,
        error: message,
      });
    }
  }

  return { attempts, screeningState };
}
