/**
 * Resend HTTP mailer. Used when RESEND_API_KEY is set.
 */
import type { Mailer, SendEmailInput, SendEmailResult } from './types';

export type ResendMailerOptions = {
  apiKey: string;
  from: string;
  replyTo?: string;
  fetchImpl?: typeof fetch;
};

export function createResendMailer(options: ResendMailerOptions): Mailer {
  const fetchImpl = options.fetchImpl ?? fetch;
  return {
    async send(input: SendEmailInput): Promise<SendEmailResult> {
      try {
        const res = await fetchImpl('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${options.apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: options.from,
            to: [input.to],
            subject: input.subject,
            text: input.text,
            html: input.html,
            reply_to: input.replyTo ?? options.replyTo ?? undefined,
          }),
        });
        if (!res.ok) {
          return { ok: false, error: `resend_http_${res.status}` };
        }
        const body: unknown = await res.json().catch(() => null);
        const id =
          body &&
          typeof body === 'object' &&
          'id' in body &&
          typeof (body as { id: unknown }).id === 'string'
            ? (body as { id: string }).id
            : null;
        return { ok: true, providerMessageId: id };
      } catch {
        return { ok: false, error: 'resend_network_error' };
      }
    },
  };
}
