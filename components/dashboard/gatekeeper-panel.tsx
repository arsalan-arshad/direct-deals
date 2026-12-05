import { RescreenButton } from '@/components/dashboard/rescreen-button';
import { ScoreChip } from '@/components/dashboard/score-chip';
import type { DashboardBriefDetail } from '@/src/modules/briefs/detail';

function checkLabel(key: string): string {
  switch (key) {
    case 'brand_legitimacy':
      return 'Brand looks real';
    case 'budget_fit':
      return 'Budget fits selected package';
    case 'no_go_conflict':
      return 'No no-go conflict found';
    default:
      return key.replace(/_/g, ' ');
  }
}

export function GatekeeperPanel({ brief }: { brief: DashboardBriefDetail }) {
  const checks =
    brief.screening?.checks &&
    typeof brief.screening.checks === 'object' &&
    brief.screening.checks !== null
      ? (brief.screening.checks as Record<
          string,
          { result?: string; notes?: string; categories?: string[] }
        >)
      : null;

  return (
    <section className="mt-8 rounded-[var(--dd-radius-md)] border border-[var(--dd-color-border)] bg-[var(--dd-color-surface)] p-5">
      <h2 className="text-sm font-semibold tracking-wide text-[var(--dd-color-muted)] uppercase">
        Gatekeeper
      </h2>
      <div className="mt-3 space-y-1">
        <p className="text-sm font-medium text-[var(--dd-color-ink)]">
          Score {brief.latestScore ?? '—'} · {brief.scoreBandLabel}
        </p>
        <ScoreChip
          score={brief.latestScore}
          band={brief.scoreBand}
          summary={brief.latestSummary}
        />
      </div>

      {brief.screeningBadge ? (
        <p className="mt-3 text-sm text-[var(--dd-color-ink-soft)]">
          {brief.screeningBadge.label}
        </p>
      ) : null}

      {brief.screeningState === 'needs_review' ? (
        <RescreenButton briefId={brief.id} />
      ) : null}

      {checks ? (
        <ul className="mt-4 space-y-2 text-sm">
          {Object.entries(checks).map(([key, value]) => {
            const result = value.result ?? 'unknown';
            const pass = result === 'pass';
            const mark = pass ? '✓' : result === 'fail' ? '✗' : '·';
            let label = checkLabel(key);
            if (key === 'no_go_conflict' && result === 'fail') {
              label = `No-go conflict${
                value.categories?.length
                  ? ` (${value.categories.join(', ')})`
                  : ''
              }`;
            }
            return (
              <li key={key} className="flex gap-2 text-[var(--dd-color-ink)]">
                <span aria-hidden="true">{mark}</span>
                <span>
                  {label}
                  {value.notes ? (
                    <span className="text-[var(--dd-color-muted)]">
                      {' '}
                      — {value.notes}
                    </span>
                  ) : null}
                </span>
              </li>
            );
          })}
        </ul>
      ) : null}

      {brief.clarifications.length > 0 ? (
        <div className="mt-4 border-t border-[var(--dd-color-border)] pt-4">
          <h3 className="text-sm font-medium">Clarifications</h3>
          <ul className="mt-2 space-y-3 text-sm">
            {brief.clarifications.map((c) => (
              <li key={c.position}>
                <p className="text-[var(--dd-color-ink)]">
                  Q{c.position}. {c.question}
                </p>
                <p className="mt-1 text-[var(--dd-color-ink-soft)]">
                  A: {c.answer ?? 'Awaiting answer'}
                </p>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
