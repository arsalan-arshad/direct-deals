/**
 * Dev/agent mailer: log without plain-text recipient addresses (emails.mdc / EMAILS.md).
 * Console when RESEND_API_KEY empty — never treat as production delivery.
 */
import { maskEmail } from './mask-email';
import type { Mailer, SendEmailInput, SendEmailResult } from './types';

export function createConsoleMailer(): Mailer {
  return {
    async send(input: SendEmailInput): Promise<SendEmailResult> {
      console.info('[email:console]', {
        toMasked: maskEmail(input.to),
        subject: input.subject,
        textLength: input.text.length,
      });
      // Body may contain fictional pilot emails in local/dev; keep for debugging
      // but never ship this path in production with real recipients.
      console.info('[email:console:text]\n' + input.text);
      return { ok: true, providerMessageId: null };
    },
  };
}
