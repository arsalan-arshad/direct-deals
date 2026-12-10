import { describe, expect, it, vi } from 'vitest';

import { loadCreatorPageSourceByHandle } from './load-page-source';

describe('loadCreatorPageSourceByHandle', () => {
  it('returns unavailable when creators select hits a missing column', async () => {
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
    const result = await loadCreatorPageSourceByHandle(db as never, 'alexsample');
    warn.mockRestore();

    expect(result).toEqual({ ok: false, code: 'unavailable' });
  });

  it('returns not_found for invalid handles without querying', async () => {
    const db = { select: vi.fn() };
    const result = await loadCreatorPageSourceByHandle(db as never, 'BAD HANDLE');
    expect(result).toEqual({ ok: false, code: 'not_found' });
    expect(db.select).not.toHaveBeenCalled();
  });
});
