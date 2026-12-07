/**
 * Read magic-link URLs captured by the console mailer when
 * `E2E_EMAIL_CAPTURE_PATH` is set (see playwright.config.ts).
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

export type CapturedEmail = {
  subject: string;
  text: string;
  html: string | null;
  at: number;
};

export function emailCapturePath(): string | null {
  const path = process.env.E2E_EMAIL_CAPTURE_PATH?.trim();
  return path && path.length > 0 ? path : null;
}

export function clearEmailCapture(): void {
  const path = emailCapturePath();
  if (!path) return;
  writeFileSync(path, '', 'utf8');
}

export function readCapturedEmails(): CapturedEmail[] {
  const path = emailCapturePath();
  if (!path || !existsSync(path)) return [];
  const raw = readFileSync(path, 'utf8');
  return raw
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => JSON.parse(line) as CapturedEmail);
}

/** Extract first http(s) URL from captured email text (magic link). */
export function extractMagicLinkUrl(email: CapturedEmail): string | null {
  const match = email.text.match(/https?:\/\/[^\s]+/);
  return match?.[0] ?? null;
}

export async function waitForMagicLink(opts?: {
  timeoutMs?: number;
  subjectIncludes?: string;
}): Promise<{ email: CapturedEmail; url: string }> {
  const timeoutMs = opts?.timeoutMs ?? 15_000;
  const deadline = Date.now() + timeoutMs;
  const subjectIncludes = opts?.subjectIncludes ?? 'Sign in';

  while (Date.now() < deadline) {
    const emails = readCapturedEmails();
    for (let i = emails.length - 1; i >= 0; i--) {
      const email = emails[i];
      if (!email) continue;
      if (!email.subject.includes(subjectIncludes)) continue;
      const url = extractMagicLinkUrl(email);
      if (url) return { email, url };
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('Timed out waiting for captured magic-link email');
}
