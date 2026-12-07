/**
 * Playwright-only email capture (E2E_EMAIL_CAPTURE_PATH).
 * Kept out of the console-mailer static graph so client imports of
 * maskEmail via the email barrel never pull node:fs.
 */
import { appendFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

export function appendCapturedEmail(input: {
  path: string;
  subject: string;
  text: string;
  html: string | null;
}): void {
  mkdirSync(dirname(input.path), { recursive: true });
  appendFileSync(
    input.path,
    `${JSON.stringify({
      subject: input.subject,
      text: input.text,
      html: input.html,
      at: Date.now(),
    })}\n`,
    'utf8',
  );
}
