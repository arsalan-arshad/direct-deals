/**
 * Dev/agent mailer: log without plain-text recipient addresses (emails.mdc / EMAILS.md).
 * Console when RESEND_API_KEY empty — never treat as production delivery.
 *
 * When `E2E_EMAIL_CAPTURE_PATH` is set (Playwright), append a JSON line so E2E
 * can open the magic-link URL without a real inbox.
 */
import { appendFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

import { maskEmail } from './mask-email';
import type { Mailer, SendEmailInput, SendEmailResult } from './types';

function captureForE2E(input: SendEmailInput): void {
  const path = process.env.E2E_EMAIL_CAPTURE_PATH?.trim();
  if (!path) return;
  try {
    mkdirSync(dirname(path), { recursive: true });
    appendFileSync(
      path,
      `${JSON.stringify({
        subject: input.subject,
        text: input.text,
        html: input.html ?? null,
        at: Date.now(),
      })}\n`,
      'utf8',
    );
  } catch {
    // Never fail the send path on capture I/O.
  }
}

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
      captureForE2E(input);
      return { ok: true, providerMessageId: null };
    },
  };
}
