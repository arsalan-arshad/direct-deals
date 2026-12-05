/**
 * Configurable budget range labels for the brand brief form (SCREENS S4).
 * Data-entry options only — nothing more (ADR / docs). Domain module: no Next.js.
 */

export type BudgetRangeOption = {
  /** Stable value stored on `briefs.budget_range`. */
  value: string;
  /** Brand-facing label. */
  label: string;
  /** Inclusive lower bound in minor units (e.g. cents), if numeric. */
  minMinor: number | null;
  /** Inclusive upper bound in minor units, if numeric. */
  maxMinor: number | null;
  /** ISO 4217; null for prefer-not-to-say / open-ended without currency. */
  currency: string | null;
};

/**
 * Ordered bands + "Prefer not to say".
 * Values match seed examples where possible (`1000-2500`, `prefer_not_to_say`, `500-1000`).
 */
export const BUDGET_RANGE_OPTIONS: readonly BudgetRangeOption[] = [
  {
    value: 'under-500',
    label: 'Under 500',
    minMinor: 0,
    maxMinor: 49_999,
    currency: 'AUD',
  },
  {
    value: '500-1000',
    label: '500 – 1,000',
    minMinor: 50_000,
    maxMinor: 100_000,
    currency: 'AUD',
  },
  {
    value: '1000-2500',
    label: '1,000 – 2,500',
    minMinor: 100_000,
    maxMinor: 250_000,
    currency: 'AUD',
  },
  {
    value: '2500-5000',
    label: '2,500 – 5,000',
    minMinor: 250_000,
    maxMinor: 500_000,
    currency: 'AUD',
  },
  {
    value: '5000-plus',
    label: '5,000+',
    minMinor: 500_000,
    maxMinor: null,
    currency: 'AUD',
  },
  {
    value: 'prefer_not_to_say',
    label: 'Prefer not to say',
    minMinor: null,
    maxMinor: null,
    currency: null,
  },
] as const;

const byValue = new Map(BUDGET_RANGE_OPTIONS.map((o) => [o.value, o]));

export function isBudgetRangeValue(value: string): boolean {
  return byValue.has(value);
}

export function getBudgetRangeOption(value: string): BudgetRangeOption | undefined {
  return byValue.get(value);
}

/** Label for emails / dashboard; falls back to the raw value. */
export function budgetRangeLabel(value: string): string {
  return byValue.get(value)?.label ?? value;
}

export function budgetRangeBounds(value: string): {
  minMinor: number | null;
  maxMinor: number | null;
  currency: string | null;
} {
  const opt = byValue.get(value);
  if (!opt) return { minMinor: null, maxMinor: null, currency: null };
  return {
    minMinor: opt.minMinor,
    maxMinor: opt.maxMinor,
    currency: opt.currency,
  };
}
