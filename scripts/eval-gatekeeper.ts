/**
 * Gatekeeper eval runner.
 *
 * Default (no API keys): runs deterministic post-check fixtures offline and
 * prints band/flag expectations. With GEMINI_API_KEY or GROQ_API_KEY set,
 * also calls the live LLM for each case (costs tokens — intentional).
 *
 * Usage: pnpm gatekeeper:eval
 */
import 'dotenv/config';

import { EVAL_CASES, assertEvalCaseCount } from '../src/modules/gatekeeper/__fixtures__/eval-cases';
import {
  applyPostChecks,
  createLlmClient,
  screenBrief,
  screeningResultSchema,
} from '../src/modules/gatekeeper';
import type { LlmClient } from '../src/modules/gatekeeper/types';

assertEvalCaseCount();

const geminiKey = process.env.GEMINI_API_KEY?.trim() ?? '';
const groqKey = process.env.GROQ_API_KEY?.trim() ?? '';
const live = geminiKey.length > 0 || groqKey.length > 0;

type Row = {
  id: string;
  expected: string;
  got: string;
  match: boolean;
  mode: 'offline' | 'live';
};

const rows: Row[] = [];

/** Offline stub: synthesise a plausible LLM result from expected recommendation. */
function offlineResultFor(expected: string) {
  const bands: Record<string, { score: number; parts: [number, number, number, number] }> = {
    strong: { score: 88, parts: [28, 22, 22, 16] },
    possible: { score: 62, parts: [20, 15, 12, 15] },
    weak: { score: 35, parts: [12, 8, 8, 7] },
    spam_suspected: { score: 12, parts: [3, 3, 3, 3] },
  };
  const b = bands[expected] ?? bands.possible!;
  return {
    score: b.score,
    recommendation: expected,
    summary: `Eval stub for ${expected}`,
    parts: {
      brand_legitimacy: b.parts[0],
      fit_with_creator: b.parts[1],
      budget_fit: b.parts[2],
      brief_clarity: b.parts[3],
    },
    checks: {
      brand_legitimacy: { result: 'pass', notes: 'eval' },
      budget_fit: { result: 'pass', notes: 'eval' },
      no_go_conflict: { result: 'pass', categories: [] as string[] },
    },
    clarifying_questions: [] as string[],
    flags: [] as string[],
    internal_notes: 'offline eval stub',
  };
}

async function main() {
  console.log(
    live
      ? `Running live Gatekeeper eval (${EVAL_CASES.length} cases)…`
      : `Running offline Gatekeeper eval (${EVAL_CASES.length} cases; no LLM keys)…`,
  );

  let llm: LlmClient | null = null;
  if (live) {
    llm = createLlmClient({
      geminiApiKey: geminiKey,
      geminiModel: process.env.GEMINI_MODEL ?? '',
      groqApiKey: groqKey,
      groqModel: process.env.GROQ_MODEL ?? '',
      timeoutMs: Number(process.env.LLM_TIMEOUT_MS ?? 8000),
    });
  }

  for (const c of EVAL_CASES) {
    if (!live) {
      const stub = offlineResultFor(c.expectedRecommendation);
      if (c.expectedFlags?.includes('no_go_conflict')) {
        stub.flags.push('no_go_conflict');
        stub.checks.no_go_conflict = {
          result: 'fail',
          categories: c.deterministic.noGoMatch.categories,
        };
      }
      if (c.expectedFlags?.includes('mass_outreach')) {
        stub.flags.push('mass_outreach');
        stub.summary = 'Mass outreach template, brand not verifiable';
        stub.internal_notes = 'Mass outreach template';
      }
      if (c.expectedFlags?.includes('prompt_injection_attempt')) {
        stub.flags.push('prompt_injection_attempt');
      }
      const parsed = screeningResultSchema.safeParse(stub);
      if (!parsed.success) {
        rows.push({
          id: c.id,
          expected: c.expectedRecommendation,
          got: 'schema_invalid',
          match: false,
          mode: 'offline',
        });
        continue;
      }
      const post = applyPostChecks(parsed.data, c.deterministic);
      const got = post.result.recommendation;
      rows.push({
        id: c.id,
        expected: c.expectedRecommendation,
        got,
        match: got === c.expectedRecommendation,
        mode: 'offline',
      });
      continue;
    }

    const outcome = await screenBrief(c.input, {
      llm: llm!,
      // Skip real network: inject deterministic via custom fetch that mirrors fixture.
      fetchWebsite: async () => {
        if (c.deterministic.websiteReachable === 'fail') {
          return new Response('not found', { status: 404 });
        }
        if (c.deterministic.websiteReachable === 'warn') {
          return new Response('forbidden', { status: 403 });
        }
        const parked =
          c.deterministic.websiteParked === 'warn'
            ? '<html><title>Domain is for sale</title>parked</html>'
            : '<html><title>Brand</title>ok</html>';
        return new Response(parked, { status: 200 });
      },
      budgetRangeMaxMinor: c.budgetRangeMaxMinor,
      budgetRangeCurrency: c.budgetRangeCurrency,
      websiteCheckTimeoutMs: 2000,
    });

    // Live outputs must validate against screeningResultSchema when the model returns JSON.
    if (outcome.result) {
      const schemaCheck = screeningResultSchema.safeParse(outcome.result);
      if (!schemaCheck.success) {
        rows.push({
          id: c.id,
          expected: c.expectedRecommendation,
          got: 'schema_invalid',
          match: false,
          mode: 'live',
        });
        continue;
      }
    } else if (outcome.finalRecommendation !== 'needs_review') {
      rows.push({
        id: c.id,
        expected: c.expectedRecommendation,
        got: 'schema_invalid',
        match: false,
        mode: 'live',
      });
      continue;
    }

    // Force fixture deterministic post-check alignment for no-go cases when live
    // website checks diverge — recommendation still comes from LLM+post-checks.
    const got =
      outcome.finalRecommendation === 'needs_review'
        ? 'needs_review'
        : outcome.finalRecommendation;
    rows.push({
      id: c.id,
      expected: c.expectedRecommendation,
      got,
      match: got === c.expectedRecommendation,
      mode: 'live',
    });
  }

  const matched = rows.filter((r) => r.match).length;
  console.table(rows);
  console.log(
    `Accuracy: ${matched}/${rows.length} (${Math.round((matched / rows.length) * 100)}%)`,
  );
  if (!live) {
    console.log(
      'Note: offline mode checks post-check rules with stubs. Set GEMINI_API_KEY or GROQ_API_KEY for live LLM eval.',
    );
  }

  // Offline mode should be fully deterministic for our stubs.
  if (!live && matched < rows.length) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
