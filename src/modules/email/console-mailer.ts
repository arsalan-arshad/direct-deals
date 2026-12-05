/**
 * Dev/agent mailer: log type-safe fields without dumping full PII bodies to structured logs.
 * Still prints subject + to for local debugging (EMAILS.md: console when RESEND_API_KEY empty).
 */
import type { Mailer, SendEmailInput, SendEmailResult } from './types';

export function createConsoleMailer(): Mailer {
  return {
    async send(input: SendEmailInput): Promise<SendEmailResult> {
      // Console path for local/dev — never treat as production delivery.
      console.info('[email:console]', {
        to: input.to,
        subject: input.subject,
        textLength: input.text.length,
      });
      console.info('[email:console:text]\n' + input.text);
      return { ok: true, providerMessageId: null };
    },
  };
}
