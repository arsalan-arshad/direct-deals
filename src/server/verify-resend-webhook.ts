/**
 * Verify Resend (Svix / Standard Webhooks) signatures.
 * Uses the Resend SDK verify helper; raw body required.
 */
import { Resend } from 'resend';

export type ResendWebhookHeaders = {
  id: string;
  timestamp: string;
  signature: string;
};

export type VerifyResendWebhookResult =
  | { ok: true; payload: unknown }
  | { ok: false; code: 'missing_headers' | 'invalid_signature' };

/**
 * Verify a Resend webhook. `webhookSecret` must be the `whsec_…` value from
 * the Resend webhook details page (never invent or commit a real value).
 */
export function verifyResendWebhook(input: {
  payload: string;
  headers: Partial<ResendWebhookHeaders>;
  webhookSecret: string;
}): VerifyResendWebhookResult {
  const { id, timestamp, signature } = input.headers;
  if (!id || !timestamp || !signature) {
    return { ok: false, code: 'missing_headers' };
  }
  if (!input.webhookSecret) {
    return { ok: false, code: 'invalid_signature' };
  }

  try {
    // API key unused for verify; SDK still requires a constructor arg.
    const resend = new Resend('re_webhook_verify_only');
    const payload = resend.webhooks.verify({
      payload: input.payload,
      headers: { id, timestamp, signature },
      webhookSecret: input.webhookSecret,
    });
    return { ok: true, payload };
  } catch {
    return { ok: false, code: 'invalid_signature' };
  }
}
