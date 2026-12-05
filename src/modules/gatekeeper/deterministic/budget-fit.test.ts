import { describe, expect, it } from 'vitest';

import { checkBudgetFit } from './budget-fit';

describe('budget-fit', () => {
  it('passes when range max meets floor', () => {
    expect(
      checkBudgetFit({
        rangeMaxMinor: 250_000,
        rangeCurrency: 'AUD',
        packageFloor: { amountMinor: 100_000, currency: 'AUD' },
      }),
    ).toBe('pass');
  });

  it('fails when range max below floor', () => {
    expect(
      checkBudgetFit({
        rangeMaxMinor: 49_999,
        rangeCurrency: 'AUD',
        packageFloor: { amountMinor: 100_000, currency: 'AUD' },
      }),
    ).toBe('fail');
  });

  it('returns unknown without floor or currency mismatch', () => {
    expect(
      checkBudgetFit({
        rangeMaxMinor: 250_000,
        rangeCurrency: 'AUD',
        packageFloor: null,
      }),
    ).toBe('unknown');
    expect(
      checkBudgetFit({
        rangeMaxMinor: null,
        rangeCurrency: null,
        packageFloor: { amountMinor: 100_000, currency: 'AUD' },
      }),
    ).toBe('unknown');
    expect(
      checkBudgetFit({
        rangeMaxMinor: 250_000,
        rangeCurrency: 'USD',
        packageFloor: { amountMinor: 100_000, currency: 'AUD' },
      }),
    ).toBe('unknown');
  });
});
