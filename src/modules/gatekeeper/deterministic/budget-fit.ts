/**
 * Budget range vs package floor (docs/GATEKEEPER_SCREENING.md §4).
 */
import type { CheckResult } from '../types';

export type BudgetFitInput = {
  /** Inclusive max of the brand's stated range in minor units; null if unknown. */
  rangeMaxMinor: number | null;
  rangeCurrency: string | null;
  packageFloor: { amountMinor: number; currency: string } | null;
};

/**
 * pass: range max ≥ floor (same currency).
 * fail: range max < floor.
 * unknown: no floor, prefer-not-to-say, or currency mismatch.
 */
export function checkBudgetFit(input: BudgetFitInput): CheckResult {
  const floor = input.packageFloor;
  if (!floor || floor.amountMinor <= 0) return 'unknown';
  if (input.rangeMaxMinor === null || input.rangeCurrency === null) return 'unknown';
  if (input.rangeCurrency.toUpperCase() !== floor.currency.toUpperCase()) {
    return 'unknown';
  }
  return input.rangeMaxMinor >= floor.amountMinor ? 'pass' : 'fail';
}
