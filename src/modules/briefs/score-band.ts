/**
 * Gatekeeper score chip helpers for dashboard (SCREENS S9–S10).
 * Domain module: no Next.js imports.
 */

export type ScoreBand = 'strong' | 'possible' | 'weak' | 'unavailable';

export function scoreBand(score: number | null | undefined): ScoreBand {
  if (score == null || Number.isNaN(score)) return 'unavailable';
  if (score >= 75) return 'strong';
  if (score >= 50) return 'possible';
  return 'weak';
}

export function scoreBandLabel(band: ScoreBand): string {
  switch (band) {
    case 'strong':
      return 'Strong';
    case 'possible':
      return 'Possible';
    case 'weak':
      return 'Weak';
    case 'unavailable':
      return 'Unavailable';
  }
}

export function screeningStateBadge(
  screeningState: string,
): { label: string; tone: 'neutral' | 'warn' | 'muted' } | null {
  switch (screeningState) {
    case 'pending':
    case 'screening':
      return { label: 'Screening…', tone: 'neutral' };
    case 'awaiting_brand_answers':
      return { label: 'Awaiting brand answers', tone: 'warn' };
    case 'needs_review':
      return { label: 'Screening unavailable', tone: 'muted' };
    default:
      return null;
  }
}
