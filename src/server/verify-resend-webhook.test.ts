import { createHmac, randomBytes } from 'node:crypto';

import { describe, expect, it } from 'vitest';

import { verifyResendWebhook } from './verify-resend-webhook';

/** Build a Standard Webhooks / Svix-compatible signing secret for unit tests only. */
function testWebhookSecret(): string {
  return `whsec_${randomBytes(24).toString('base64')}`;
}

function signPayload(
  secret: string,
  msgId: string,
  timestamp: string,
  payload: string,
): string {
  const key = Buffer.from(secret.replace(/^whsec_/, ''), 'base64');
  const toSign = `${msgId}.${timestamp}.${payload}`;
  const sig = createHmac('sha256', key).update(toSign).digest('base64');
  return `v1,${sig}`;
}

describe('verifyResendWebhook', () => {
  it('accepts a correctly signed payload', () => {
    const secret = testWebhookSecret();
    const payload = JSON.stringify({
      type: 'email.bounced',
      data: { to: ['a@example.com'], email_id: 'e1' },
    });
    const id = 'msg_test_1';
    const timestamp = String(Math.floor(Date.now() / 1000));
    const signature = signPayload(secret, id, timestamp, payload);

    const result = verifyResendWebhook({
      payload,
      headers: { id, timestamp, signature },
      webhookSecret: secret,
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.payload).toMatchObject({ type: 'email.bounced' });
    }
  });

  it('rejects missing headers and bad signatures', () => {
    const secret = testWebhookSecret();
    expect(
      verifyResendWebhook({
        payload: '{}',
        headers: {},
        webhookSecret: secret,
      }).ok,
    ).toBe(false);

    expect(
      verifyResendWebhook({
        payload: '{}',
        headers: {
          id: 'msg_x',
          timestamp: String(Math.floor(Date.now() / 1000)),
          signature: 'v1,not-a-real-sig',
        },
        webhookSecret: secret,
      }).ok,
    ).toBe(false);

    expect(
      verifyResendWebhook({
        payload: '{}',
        headers: {
          id: 'msg_x',
          timestamp: String(Math.floor(Date.now() / 1000)),
          signature: 'v1,abc',
        },
        webhookSecret: '',
      }).ok,
    ).toBe(false);
  });
});
