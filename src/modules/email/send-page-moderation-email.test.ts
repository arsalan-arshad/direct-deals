import { describe, expect, it, vi } from 'vitest';

import {
  clearPageApprovedLedgerForCreator,
  sendPageApprovedEmail,
  sendPageRejectedEmail,
} from './send-page-moderation-email';
import { EMAIL_TYPE_PAGE_APPROVED, EMAIL_TYPE_PAGE_REJECTED } from './types';

function mockDb(opts: {
  suppressed?: boolean;
  existing?: { id: string; status: string } | null;
}) {
  const insertValues = vi.fn();
  const insertReturning = vi.fn(async () => [{ id: 'ledger-1' }]);
  const updateSet = vi.fn(() => ({
    where: vi.fn(async () => undefined),
  }));
  const deleteWhere = vi.fn(async () => undefined);

  const selectLimit = vi
    .fn()
    .mockResolvedValueOnce(
      opts.suppressed ? [{ emailHash: 'h' }] : [],
    )
    .mockResolvedValueOnce(opts.existing ? [opts.existing] : []);

  const db = {
    select: vi.fn(() => ({
      from: vi.fn(() => ({
        where: vi.fn(() => ({
          limit: selectLimit,
        })),
      })),
    })),
    insert: vi.fn(() => ({
      values: (v: unknown) => {
        insertValues(v);
        return {
          returning: insertReturning,
        };
      },
    })),
    update: vi.fn(() => ({
      set: updateSet,
    })),
    delete: vi.fn(() => ({
      where: deleteWhere,
    })),
  };

  return { db: db as never, insertValues, insertReturning, updateSet, deleteWhere };
}

describe('sendPageApprovedEmail', () => {
  it('claims ledger then sends once; second claim skips', async () => {
    const first = mockDb({ existing: null });
    const mailer = {
      send: vi.fn(async () => ({ ok: true as const, providerMessageId: 'm1' })),
    };

    const r1 = await sendPageApprovedEmail({
      db: first.db,
      mailer,
      pepper: 'pepper',
      creatorId: '11111111-1111-1111-1111-111111111111',
      recipientEmail: 'owner@example.com',
      displayName: 'Alex',
      handle: 'alex',
      pageUrl: 'https://example.com/@alex',
    });
    expect(r1.sent).toBe(true);
    expect(first.insertValues).toHaveBeenCalledWith(
      expect.objectContaining({
        emailType: EMAIL_TYPE_PAGE_APPROVED,
        briefId: null,
        status: 'queued',
      }),
    );
    expect(mailer.send).toHaveBeenCalledTimes(1);

    const second = mockDb({
      existing: { id: 'ledger-1', status: 'sent' },
    });
    const r2 = await sendPageApprovedEmail({
      db: second.db,
      mailer,
      pepper: 'pepper',
      creatorId: '11111111-1111-1111-1111-111111111111',
      recipientEmail: 'owner@example.com',
      displayName: 'Alex',
      handle: 'alex',
      pageUrl: 'https://example.com/@alex',
    });
    expect(r2.skipped).toBe(true);
    expect(mailer.send).toHaveBeenCalledTimes(1);
  });

  it('sendPageRejectedEmail claims page_rejected type', async () => {
    const { db, insertValues } = mockDb({ existing: null });
    const mailer = {
      send: vi.fn(async () => ({ ok: true as const, providerMessageId: 'm2' })),
    };
    await sendPageRejectedEmail({
      db,
      mailer,
      pepper: 'pepper',
      creatorId: '11111111-1111-1111-1111-111111111111',
      recipientEmail: 'owner@example.com',
      displayName: 'Alex',
      handle: 'alex',
      reason: 'Incomplete bio',
      appOrigin: 'https://example.com',
    });
    expect(insertValues).toHaveBeenCalledWith(
      expect.objectContaining({ emailType: EMAIL_TYPE_PAGE_REJECTED }),
    );
  });

  it('clearPageApprovedLedgerForCreator deletes approve rows', async () => {
    const { db, deleteWhere } = mockDb({ existing: null });
    await clearPageApprovedLedgerForCreator(
      db,
      '11111111-1111-1111-1111-111111111111',
    );
    expect(deleteWhere).toHaveBeenCalled();
  });
});
