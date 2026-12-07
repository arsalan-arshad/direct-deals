/**
 * Dev/agent mailer: log without plain-text recipient addresses (emails.mdc / EMAILS.md).
 * Console when RESEND_API_KEY empty — never treat as production delivery.
 *
 * When `E2E_EMAIL_CAPTURE_PATH` is set (Playwright), append a JSON line so E2E
 * can open the magic-link URL without a real inbox.
 */
import { maskEmail } from './mask-email';
import type { Mailer, SendEmailInput, SendEmailResult } from './types';

async function captureForE2E(input: SendEmailInput): Promise<void> {
  const path = process.env.E2E_EMAIL_CAPTURE_PATH?.trim();
  if (!path) return;
  // Dynamic import keeps node:fs out of this module's static graph (client-safe
  // barrel re-exports must not pull fs into brief-form etc.).
  try {
    const mod = await import('./e2e-email-capture');
    mod.appendCapturedEmail({
      path,
      subject: input.subject,
      text: input.text,
      html: input.html ?? null,
    });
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
      await captureForE2E(input);
      return { ok: true, providerMessageId: null };
    },
  };
}
