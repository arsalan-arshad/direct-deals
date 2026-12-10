import { describe, expect, it, vi } from 'vitest';

import { getBriefEligibilityByHandle } from './eligibility';

describe('getBriefEligibilityByHandle', () => {
  it('returns unavailable when currency column is missing', async () => {
    const missingColumn = Object.assign(
      new Error('Failed query: select "currency" from "creators"'),
      {
        cause: Object.assign(new Error('column "currency" does not exist'), {
          code: '42703',
        }),
      },
    );

    const db = {
      select: vi.fn(() => ({
        from: vi.fn(() => ({
          where: vi.fn(() => ({
            limit: vi.fn(async () => {
              throw missingColumn;
            }),
          })),
        })),
      })),
    };

    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const result = await getBriefEligibilityByHandle(db as never, 'alexsample');
    warn.mockRestore();

    expect(result).toEqual({ ok: false, code: 'unavailable' });
  });
});
