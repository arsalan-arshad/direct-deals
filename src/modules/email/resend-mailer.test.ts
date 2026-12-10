import { describe, expect, it, vi } from 'vitest';

import { createResendMailer } from './resend-mailer';

describe('createResendMailer', () => {
  it('maps Resend HTTP errors to a code without recipient text', async () => {
    const fetchImpl = vi.fn(async () =>
      Response.json(
        {
          statusCode: 422,
          name: 'validation_error',
          message: 'Invalid `to` field. Avoid example.com addresses.',
        },
        { status: 422 },
      ),
    );

    const mailer = createResendMailer({
      apiKey: 're_test',
      from: 'Direct Deals <hello@arsalandev.studio>',
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    const result = await mailer.send({
      to: 'smoke@example.com',
      subject: 'test',
      text: 'hi',
      html: '<p>hi</p>',
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toBe('resend_http_422_validation_error');
      expect(result.error).not.toMatch(/@/);
      expect(result.error).not.toMatch(/example\.com/);
    }
  });

  it('returns provider message id on success', async () => {
    const fetchImpl = vi.fn(async () =>
      Response.json({ id: 'msg_123' }, { status: 200 }),
    );
    const mailer = createResendMailer({
      apiKey: 're_test',
      from: 'Direct Deals <hello@arsalandev.studio>',
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    const result = await mailer.send({
      to: 'delivered@resend.dev',
      subject: 'ok',
      text: 'ok',
      html: '<p>ok</p>',
    });
    expect(result).toEqual({ ok: true, providerMessageId: 'msg_123' });
  });
});
