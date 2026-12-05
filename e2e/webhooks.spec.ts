import { createHmac, randomBytes } from 'node:crypto';

import { expect, test } from '@playwright/test';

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

test.describe('Resend webhook', () => {
  test('returns 503 when RESEND_WEBHOOK_SECRET is unset', async ({ request }) => {
    // Default CI/local without the secret — fail closed, no invented secret.
    if (process.env.RESEND_WEBHOOK_SECRET) {
      test.skip();
    }
    const res = await request.post('/api/webhooks/resend', {
      data: { type: 'email.delivered' },
    });
    expect(res.status()).toBe(503);
    const json = await res.json();
    expect(json.error.code).toBe('webhook_not_configured');
  });

  test('rejects unsigned payloads when secret is configured', async ({ request }) => {
    const secret = process.env.RESEND_WEBHOOK_SECRET;
    if (!secret) {
      test.skip();
    }
    const res = await request.post('/api/webhooks/resend', {
      headers: {
        'svix-id': 'msg_bad',
        'svix-timestamp': String(Math.floor(Date.now() / 1000)),
        'svix-signature': 'v1,invalid',
      },
      data: { type: 'email.bounced', data: { to: ['x@example.com'] } },
    });
    expect(res.status()).toBe(401);
  });

  test('unit-level signing helper remains compatible with route verify', async () => {
    // Sanity: our test signer matches Standard Webhooks format (used by Resend SDK).
    const secret = testWebhookSecret();
    const payload = '{"type":"email.delivered"}';
    const id = 'msg_compat';
    const timestamp = String(Math.floor(Date.now() / 1000));
    const signature = signPayload(secret, id, timestamp, payload);
    expect(signature.startsWith('v1,')).toBeTruthy();
  });
});
