import { describe, expect, it } from 'vitest';

import { suppressionIntentsFromResendEvent } from './resend-webhook';

describe('suppressionIntentsFromResendEvent', () => {
  it('maps email.bounced recipients to bounce suppressions', () => {
    const intents = suppressionIntentsFromResendEvent({
      type: 'email.bounced',
      created_at: '2026-12-05T00:00:00.000Z',
      data: {
        email_id: 'msg_bounce',
        to: ['brand@harbourswim.example'],
        from: 'noreply@deals.arsalandev.studio',
        subject: 'Your brief is under review',
        created_at: '2026-12-05T00:00:00.000Z',
        bounce: { message: '550', subType: 'General', type: 'Permanent' },
      },
    });
    expect(intents).toEqual([
      {
        email: 'brand@harbourswim.example',
        reason: 'bounce',
        providerEmailId: 'msg_bounce',
        eventType: 'email.bounced',
      },
    ]);
  });

  it('maps email.complained to complaint', () => {
    const intents = suppressionIntentsFromResendEvent({
      type: 'email.complained',
      created_at: '2026-12-05T00:00:00.000Z',
      data: {
        email_id: 'msg_complaint',
        to: ['sam@brand.example'],
        from: 'noreply@deals.arsalandev.studio',
        subject: 'Update',
        created_at: '2026-12-05T00:00:00.000Z',
      },
    });
    expect(intents[0]?.reason).toBe('complaint');
    expect(intents[0]?.email).toBe('sam@brand.example');
  });

  it('maps suppression.added origin', () => {
    const intents = suppressionIntentsFromResendEvent({
      type: 'suppression.added',
      created_at: '2026-12-05T00:00:00.000Z',
      data: {
        id: 'sup_1',
        email: 'gone@example.com',
        origin: 'manual',
        source_id: null,
        created_at: '2026-12-05T00:00:00.000Z',
      },
    });
    expect(intents).toEqual([
      {
        email: 'gone@example.com',
        reason: 'manual',
        providerEmailId: null,
        eventType: 'suppression.added',
      },
    ]);
  });

  it('ignores delivered events', () => {
    expect(
      suppressionIntentsFromResendEvent({
        type: 'email.delivered',
        data: { to: ['ok@example.com'], email_id: 'x' },
      }),
    ).toEqual([]);
  });
});
