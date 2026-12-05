/**
 * Mailer interface (docs/EMAILS.md). Tests use a fake; empty RESEND_API_KEY → console.
 * Domain module: no Next.js imports.
 */

export type SendEmailInput = {
  to: string;
  subject: string;
  text: string;
  html: string;
  /** Optional reply-to. */
  replyTo?: string;
};

export type SendEmailResult =
  | { ok: true; providerMessageId: string | null }
  | { ok: false; error: string };

export interface Mailer {
  send(input: SendEmailInput): Promise<SendEmailResult>;
}

export const EMAIL_TYPE_AUTH_MAGIC_LINK = 'auth_magic_link' as const;
export const EMAIL_TYPE_BRAND_UNDER_REVIEW = 'brand_under_review' as const;
export const EMAIL_TYPE_BRAND_CLARIFYING_QUESTIONS =
  'brand_clarifying_questions' as const;
