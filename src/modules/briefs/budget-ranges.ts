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

const DEFAULT_CURRENCY = 'AUD';

type BudgetRangeBase = {
  value: string;
  /** Amount portion only; currency code is prefixed for display. */
  amountLabel: string;
  minMinor: number | null;
  maxMinor: number | null;
  /** When false, no currency (prefer not to say). */
  priced: boolean;
};

/**
 * Ordered bands + "Prefer not to say".
 * Values match seed examples where possible (`1000-2500`, `prefer_not_to_say`, `500-1000`).
 */
const BUDGET_RANGE_BASE: readonly BudgetRangeBase[] = [
  {
    value: 'under-500',
    amountLabel: 'Under 500',
    minMinor: 0,
    maxMinor: 49_999,
    priced: true,
  },
  {
    value: '500-1000',
    amountLabel: '500 – 1,000',
    minMinor: 50_000,
    maxMinor: 100_000,
    priced: true,
  },
  {
    value: '1000-2500',
    amountLabel: '1,000 – 2,500',
    minMinor: 100_000,
    maxMinor: 250_000,
    priced: true,
  },
  {
    value: '2500-5000',
    amountLabel: '2,500 – 5,000',
    minMinor: 250_000,
    maxMinor: 500_000,
    priced: true,
  },
  {
    value: '5000-plus',
    amountLabel: '5,000+',
    minMinor: 500_000,
    maxMinor: null,
    priced: true,
  },
  {
    value: 'prefer_not_to_say',
    amountLabel: 'Prefer not to say',
    minMinor: null,
    maxMinor: null,
    priced: false,
  },
] as const;

const byValue = new Map(BUDGET_RANGE_BASE.map((o) => [o.value, o]));

function normaliseCurrency(currency: string | null | undefined): string {
  const code = currency?.trim().toUpperCase();
  return code && /^[A-Z]{3}$/.test(code) ? code : DEFAULT_CURRENCY;
}

function labelFor(base: BudgetRangeBase, currency: string): string {
  if (!base.priced) return base.amountLabel;
  return `${currency} ${base.amountLabel}`;
}

function toOption(base: BudgetRangeBase, currency: string): BudgetRangeOption {
  return {
    value: base.value,
    label: labelFor(base, currency),
    minMinor: base.minMinor,
    maxMinor: base.maxMinor,
    currency: base.priced ? currency : null,
  };
}

/** Default options using AUD (legacy callers / tests). */
export const BUDGET_RANGE_OPTIONS: readonly BudgetRangeOption[] = BUDGET_RANGE_BASE.map(
  (base) => toOption(base, DEFAULT_CURRENCY),
);

/** Options labelled with the creator page currency (e.g. "AUD 500 – 1,000"). */
export function budgetRangesForCurrency(
  currency: string | null | undefined,
): BudgetRangeOption[] {
  const code = normaliseCurrency(currency);
  return BUDGET_RANGE_BASE.map((base) => toOption(base, code));
}

export function isBudgetRangeValue(value: string): boolean {
  return byValue.has(value);
}

export function getBudgetRangeOption(
  value: string,
  currency?: string | null,
): BudgetRangeOption | undefined {
  const base = byValue.get(value);
  if (!base) return undefined;
  return toOption(base, normaliseCurrency(currency));
}

/** Label for emails / dashboard; falls back to the raw value. */
export function budgetRangeLabel(
  value: string,
  currency?: string | null,
): string {
  const base = byValue.get(value);
  if (!base) return value;
  return labelFor(base, normaliseCurrency(currency));
}

export function budgetRangeBounds(
  value: string,
  currency?: string | null,
): {
  minMinor: number | null;
  maxMinor: number | null;
  currency: string | null;
} {
  const base = byValue.get(value);
  if (!base) return { minMinor: null, maxMinor: null, currency: null };
  return {
    minMinor: base.minMinor,
    maxMinor: base.maxMinor,
    currency: base.priced ? normaliseCurrency(currency) : null,
  };
}
