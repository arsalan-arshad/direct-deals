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
export const EMAIL_TYPE_CREATOR_NEW_BRIEF = 'creator_new_brief' as const;
export const EMAIL_TYPE_AGENCY_NEW_BRIEF = 'agency_new_brief' as const;
export const EMAIL_TYPE_INTRO_ACCEPTED_BRAND = 'intro_accepted_brand' as const;
export const EMAIL_TYPE_INTRO_ACCEPTED_CREATOR =
  'intro_accepted_creator' as const;
export const EMAIL_TYPE_BRAND_DECLINED = 'brand_declined' as const;
export const EMAIL_TYPE_STATS_REMINDER = 'stats_reminder' as const;
export const EMAIL_TYPE_AGENCY_INVITE = 'agency_invite' as const;
export const EMAIL_TYPE_CREATOR_LINK_INVITE = 'creator_link_invite' as const;
export const EMAIL_TYPE_WELCOME = 'welcome' as const;
export const EMAIL_TYPE_PAGE_APPROVED = 'page_approved' as const;
export const EMAIL_TYPE_PAGE_REJECTED = 'page_rejected' as const;
