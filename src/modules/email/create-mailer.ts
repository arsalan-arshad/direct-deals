/**
 * Pick console or Resend mailer from env-like options.
 */
import { createConsoleMailer } from './console-mailer';
import { createResendMailer } from './resend-mailer';
import type { Mailer } from './types';

export function createMailer(options: {
  resendApiKey: string;
  emailFrom: string;
  emailReplyTo?: string;
}): Mailer {
  const key = options.resendApiKey.trim();
  if (!key) return createConsoleMailer();
  return createResendMailer({
    apiKey: key,
    from: options.emailFrom,
    replyTo: options.emailReplyTo?.trim() || undefined,
  });
}
