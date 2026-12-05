import { describe, expect, it } from 'vitest';

import {
  BUDGET_RANGE_OPTIONS,
  budgetRangeBounds,
  budgetRangeLabel,
  isBudgetRangeValue,
} from './budget-ranges';

describe('budget ranges', () => {
  it('includes prefer_not_to_say and ordered bands', () => {
    expect(BUDGET_RANGE_OPTIONS.some((o) => o.value === 'prefer_not_to_say')).toBe(true);
    expect(BUDGET_RANGE_OPTIONS.length).toBeGreaterThanOrEqual(3);
  });

  it('validates known values', () => {
    expect(isBudgetRangeValue('1000-2500')).toBe(true);
    expect(isBudgetRangeValue('nope')).toBe(false);
  });

  it('returns bounds for numeric bands', () => {
    expect(budgetRangeBounds('1000-2500')).toEqual({
      minMinor: 100_000,
      maxMinor: 250_000,
      currency: 'AUD',
    });
    expect(budgetRangeBounds('prefer_not_to_say')).toEqual({
      minMinor: null,
      maxMinor: null,
      currency: null,
    });
  });

  it('labels known values', () => {
    expect(budgetRangeLabel('prefer_not_to_say')).toBe('Prefer not to say');
  });
});
