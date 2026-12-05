import { cn } from '@/src/lib/utils';
import {
  scoreBandLabel,
  type ScoreBand,
} from '@/src/modules/briefs/score-band';

const bandClass: Record<ScoreBand, string> = {
  strong: 'bg-emerald-100 text-emerald-900 border-emerald-300',
  possible: 'bg-amber-100 text-amber-950 border-amber-300',
  weak: 'bg-stone-200 text-stone-800 border-stone-300',
  unavailable: 'bg-stone-100 text-stone-600 border-stone-200',
};

export function ScoreChip({
  score,
  band,
  summary,
}: {
  score: number | null;
  band: ScoreBand;
  summary?: string | null;
}) {
  const numberLabel = score == null ? '—' : String(score);
  const bandLabel = scoreBandLabel(band);
  return (
    <div className="flex flex-wrap items-baseline gap-2">
      <span
        className={cn(
          'inline-flex items-center gap-1.5 rounded-[var(--dd-radius-sm)] border px-2 py-0.5 text-sm font-medium',
          bandClass[band],
        )}
        title={`Gatekeeper score ${numberLabel} (${bandLabel})`}
      >
        <span aria-hidden="true">●</span>
        <span>
          {numberLabel}
          <span className="ml-1 font-normal">· {bandLabel}</span>
        </span>
      </span>
      {summary ? (
        <span className="text-sm text-[var(--dd-color-ink-soft)]">
          &ldquo;{summary}&rdquo;
        </span>
      ) : null}
    </div>
  );
}
