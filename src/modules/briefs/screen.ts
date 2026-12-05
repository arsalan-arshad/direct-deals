/**
 * Orchestrate Gatekeeper screening for a brief: load context, screen, store run,
 * update screening_state / latest_score / latest_summary, optionally queue E3.
 * Never changes brief_status. Domain module: no Next.js imports.
 */
import { asc, desc, eq, sql } from 'drizzle-orm';

import {
  auditEvents,
  briefClarifications,
  briefs,
  creatorNoGoCategories,
  creators,
  noGoCategories,
  packages,
  screeningRuns,
} from '@/src/db/schema';
import type { CreatorsDb } from '@/src/modules/creators/load-page-source';
import {
  createDefaultScreeningDeps,
  screenBrief,
  type ScreenBriefOptions,
  type ScreeningOutcome,
} from '@/src/modules/gatekeeper';
import type { Mailer } from '@/src/modules/email/types';
import { sendBrandClarifyingQuestions } from '@/src/modules/email/send-brand-clarifying-questions';

import { budgetRangeLabel } from './budget-ranges';
import {
  CLARIFY_TOKEN_TTL_MS,
  generateClarifyToken,
  hashClarifyToken,
} from './clarify-tokens';
import { notifyCreatorAgencyNewBrief } from './notify-after-screen';
import { consumeRateLimit } from './rate-limit';

export type RunScreeningConfig = {
  db: CreatorsDb;
  briefId: string;
  /** Injected deps for tests; otherwise built from env-like config. */
  screeningDeps?: ScreenBriefOptions;
  llmConfig?: {
    geminiApiKey: string;
    geminiModel: string;
    groqApiKey: string;
    groqModel: string;
    timeoutMs: number;
    promptVersion: string;
    websiteCheckTimeoutMs: number;
    dailyLimitPerCreator: number;
  };
  mailer?: Mailer;
  pepper?: string;
  appOrigin?: string;
  /** First run allows clarifying questions; re-screen does not. */
  allowClarifyingQuestions?: boolean;
};

export type RunScreeningResult =
  | {
      ok: true;
      outcome: ScreeningOutcome;
      screeningState:
        | 'screened'
        | 'awaiting_brand_answers'
        | 'needs_review';
      clarifyToken: string | null;
    }
  | { ok: false; code: 'not_found' | 'rate_limited' | 'already_running' };

function gatekeeperDailyBucketKey(creatorId: string, dayKey: string): string {
  return `gatekeeper:llm:${creatorId}:${dayKey}`;
}

function utcDayKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

async function loadNoGoForCreator(
  db: CreatorsDb,
  creatorId: string,
): Promise<Array<{ slug: string; label: string; keywords: string[] }>> {
  const rows = await db
    .select({
      slug: noGoCategories.slug,
      label: noGoCategories.label,
      keywords: noGoCategories.keywords,
      customLabel: creatorNoGoCategories.customLabel,
    })
    .from(creatorNoGoCategories)
    .leftJoin(
      noGoCategories,
      eq(creatorNoGoCategories.categoryId, noGoCategories.id),
    )
    .where(eq(creatorNoGoCategories.creatorId, creatorId));

  const out: Array<{ slug: string; label: string; keywords: string[] }> = [];
  for (const row of rows) {
    if (row.slug) {
      out.push({
        slug: row.slug,
        label: row.label ?? row.slug,
        keywords: row.keywords ?? [],
      });
    } else if (row.customLabel) {
      out.push({
        slug: `custom:${row.customLabel.toLowerCase().replace(/\s+/g, '-')}`,
        label: row.customLabel,
        keywords: [row.customLabel],
      });
    }
  }
  return out;
}

/**
 * Run screening for a brief. Safe to call from `after()`; failures leave needs_review.
 */
export async function runBriefScreening(
  config: RunScreeningConfig,
): Promise<RunScreeningResult> {
  const { db, briefId } = config;
  const allowQuestions = config.allowClarifyingQuestions !== false;

  const briefRows = await db
    .select({
      id: briefs.id,
      creatorId: briefs.creatorId,
      packageId: briefs.packageId,
      brandName: briefs.brandName,
      brandWebsiteUrl: briefs.brandWebsiteUrl,
      contactName: briefs.contactName,
      contactEmail: briefs.contactEmail,
      contactEmailDomain: briefs.contactEmailDomain,
      campaignStart: briefs.campaignStart,
      campaignEnd: briefs.campaignEnd,
      campaignFlexible: briefs.campaignFlexible,
      budgetRange: briefs.budgetRange,
      budgetRangeMaxMinor: briefs.budgetRangeMaxMinor,
      budgetCurrency: briefs.budgetCurrency,
      productUrl: briefs.productUrl,
      message: briefs.message,
      screeningState: briefs.screeningState,
    })
    .from(briefs)
    .where(eq(briefs.id, briefId))
    .limit(1);

  const brief = briefRows[0];
  if (!brief) return { ok: false, code: 'not_found' };

  // Mark running (skip if already awaiting answers mid-flight on first path).
  await db
    .update(briefs)
    .set({ screeningState: 'running', updatedAt: new Date() })
    .where(eq(briefs.id, briefId));

  const creatorRows = await db
    .select({
      displayName: creators.displayName,
      bookMeFor: creators.bookMeFor,
    })
    .from(creators)
    .where(eq(creators.id, brief.creatorId))
    .limit(1);
  const creator = creatorRows[0];
  if (!creator) return { ok: false, code: 'not_found' };

  let packageTitle: string | null = null;
  let packageFloor: { amountMinor: number; currency: string } | null = null;
  if (brief.packageId) {
    const pkgRows = await db
      .select({
        title: packages.title,
        budgetFloorMinor: packages.budgetFloorMinor,
        budgetFloorCurrency: packages.budgetFloorCurrency,
      })
      .from(packages)
      .where(eq(packages.id, brief.packageId))
      .limit(1);
    const pkg = pkgRows[0];
    if (pkg) {
      packageTitle = pkg.title;
      if (
        pkg.budgetFloorMinor != null &&
        pkg.budgetFloorCurrency &&
        pkg.budgetFloorMinor > 0
      ) {
        packageFloor = {
          amountMinor: pkg.budgetFloorMinor,
          currency: pkg.budgetFloorCurrency,
        };
      }
    }
  }

  const noGo = await loadNoGoForCreator(db, brief.creatorId);

  const clarificationRows = await db
    .select({
      question: briefClarifications.question,
      answer: briefClarifications.answer,
      position: briefClarifications.position,
    })
    .from(briefClarifications)
    .where(eq(briefClarifications.briefId, briefId))
    .orderBy(asc(briefClarifications.position));

  const clarifications = clarificationRows.map((c) => ({
    question: c.question,
    answer: c.answer,
  }));

  // Daily LLM budget per creator (0 = unlimited).
  const llmConfig = config.llmConfig;
  const dailyLimit = llmConfig?.dailyLimitPerCreator ?? 200;
  if (dailyLimit > 0) {
    const dayKey = utcDayKey(new Date());
    const limitResult = await consumeRateLimit(db, {
      bucketKey: gatekeeperDailyBucketKey(brief.creatorId, dayKey),
      limit: dailyLimit,
      windowMs: 24 * 60 * 60 * 1000,
    });
    if (!limitResult.ok) {
      await db
        .update(briefs)
        .set({
          screeningState: 'needs_review',
          latestSummary: 'Screening unavailable',
          updatedAt: new Date(),
        })
        .where(eq(briefs.id, briefId));
      return { ok: false, code: 'rate_limited' };
    }
  }

  const deps: ScreenBriefOptions =
    config.screeningDeps ??
    createDefaultScreeningDeps({
      geminiApiKey: llmConfig?.geminiApiKey ?? '',
      geminiModel: llmConfig?.geminiModel ?? '',
      groqApiKey: llmConfig?.groqApiKey ?? '',
      groqModel: llmConfig?.groqModel ?? '',
      timeoutMs: llmConfig?.timeoutMs ?? 8000,
      promptVersion: llmConfig?.promptVersion,
      websiteCheckTimeoutMs: llmConfig?.websiteCheckTimeoutMs,
    });

  const outcome = await screenBrief(
    {
      brief: {
        brandName: brief.brandName,
        brandWebsiteUrl: brief.brandWebsiteUrl,
        contactEmailDomain: brief.contactEmailDomain,
        packageTitle,
        campaignStart: brief.campaignStart,
        campaignEnd: brief.campaignEnd,
        campaignFlexible: brief.campaignFlexible,
        budgetRangeLabel: budgetRangeLabel(brief.budgetRange),
        productUrl: brief.productUrl,
        message: brief.message,
      },
      creator: {
        displayName: creator.displayName,
        bookMeFor: creator.bookMeFor ?? [],
        noGoCategories: noGo,
        packageBudgetFloor: packageFloor,
      },
      clarifications,
      allowClarifyingQuestions: allowQuestions && clarifications.length === 0,
    },
    {
      ...deps,
      budgetRangeMaxMinor: brief.budgetRangeMaxMinor,
      budgetRangeCurrency: brief.budgetCurrency,
    },
  );

  // Next run number
  const lastRun = await db
    .select({ runNumber: screeningRuns.runNumber })
    .from(screeningRuns)
    .where(eq(screeningRuns.briefId, briefId))
    .orderBy(desc(screeningRuns.runNumber))
    .limit(1);
  const runNumber = (lastRun[0]?.runNumber ?? 0) + 1;

  const recommendation =
    outcome.finalRecommendation === 'needs_review'
      ? ('needs_review' as const)
      : outcome.finalRecommendation;

  await db.insert(screeningRuns).values({
    briefId,
    runNumber,
    promptVersion: outcome.promptVersion,
    provider: outcome.provider,
    model: outcome.model,
    deterministicChecks: outcome.deterministic,
    result: outcome.result,
    score: outcome.finalScore,
    recommendation,
    summary: outcome.finalSummary,
    schemaValid: outcome.schemaValid,
    latencyMs: outcome.latencyMs,
    error: outcome.error,
  });

  const questions =
    allowQuestions &&
    outcome.finalRecommendation !== 'needs_review' &&
    outcome.clarifyingQuestions.length > 0
      ? outcome.clarifyingQuestions.slice(0, 2)
      : [];

  let clarifyToken: string | null = null;
  let screeningState: 'screened' | 'awaiting_brand_answers' | 'needs_review' =
    outcome.finalRecommendation === 'needs_review' ? 'needs_review' : 'screened';

  if (questions.length > 0) {
    clarifyToken = generateClarifyToken();
    const tokenHash = hashClarifyToken(clarifyToken);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + CLARIFY_TOKEN_TTL_MS);

    for (let i = 0; i < questions.length; i++) {
      await db.insert(briefClarifications).values({
        briefId,
        position: (i + 1) as 1 | 2,
        question: questions[i]!,
        answer: null,
        tokenHash,
        sentAt: now,
        expiresAt,
      });
    }

    screeningState = 'awaiting_brand_answers';

    if (config.mailer && config.appOrigin && config.pepper !== undefined) {
      const origin = config.appOrigin.replace(/\/$/, '');
      const clarifyUrl = `${origin}/clarify/${encodeURIComponent(clarifyToken)}`;
      try {
        await sendBrandClarifyingQuestions({
          db,
          mailer: config.mailer,
          pepper: config.pepper,
          briefId,
          contactEmail: brief.contactEmail,
          contactName: brief.contactName,
          creatorDisplayName: creator.displayName,
          questions,
          clarifyUrl,
        });
      } catch {
        console.info('[email:e3]', { briefId, error: 'send_failed' });
      }
    }
  }

  await db
    .update(briefs)
    .set({
      screeningState,
      latestScore:
        outcome.finalRecommendation === 'needs_review' ? null : outcome.finalScore,
      latestSummary: outcome.finalSummary,
      updatedAt: new Date(),
    })
    .where(eq(briefs.id, briefId));

  await db.insert(auditEvents).values({
    entityType: 'brief',
    entityId: briefId,
    action: 'brief.screened',
    actorType: 'gatekeeper',
    metadata: {
      runNumber,
      recommendation,
      screeningState,
      schemaValid: outcome.schemaValid,
      provider: outcome.provider,
      score: outcome.finalScore,
    },
  });

  // E4/E5 when screening finished (or needs_review) — not while awaiting answers.
  if (
    config.mailer &&
    config.appOrigin &&
    config.pepper !== undefined &&
    (screeningState === 'screened' || screeningState === 'needs_review')
  ) {
    try {
      await notifyCreatorAgencyNewBrief({
        db,
        mailer: config.mailer,
        pepper: config.pepper,
        appOrigin: config.appOrigin,
        briefId,
        screeningState,
        outcome,
      });
    } catch {
      console.info('[email:e4e5]', { briefId, error: 'send_failed' });
    }
  }

  return { ok: true, outcome, screeningState, clarifyToken };
}

/** Count screening runs for a brief (tests / admin). */
export async function countScreeningRuns(
  db: CreatorsDb,
  briefId: string,
): Promise<number> {
  const rows = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(screeningRuns)
    .where(eq(screeningRuns.briefId, briefId));
  return rows[0]?.n ?? 0;
}

export async function getLatestScreeningRun(
  db: CreatorsDb,
  briefId: string,
): Promise<{
  score: number | null;
  recommendation: string | null;
  summary: string | null;
  schemaValid: boolean;
} | null> {
  const rows = await db
    .select({
      score: screeningRuns.score,
      recommendation: screeningRuns.recommendation,
      summary: screeningRuns.summary,
      schemaValid: screeningRuns.schemaValid,
    })
    .from(screeningRuns)
    .where(eq(screeningRuns.briefId, briefId))
    .orderBy(desc(screeningRuns.runNumber))
    .limit(1);
  return rows[0] ?? null;
}
