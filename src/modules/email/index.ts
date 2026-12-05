export type { Mailer, SendEmailInput, SendEmailResult } from './types';
export {
  EMAIL_TYPE_AUTH_MAGIC_LINK,
  EMAIL_TYPE_BRAND_UNDER_REVIEW,
  EMAIL_TYPE_BRAND_CLARIFYING_QUESTIONS,
} from './types';
export { createMailer } from './create-mailer';
export { createConsoleMailer } from './console-mailer';
export { createResendMailer } from './resend-mailer';
export { maskEmail } from './mask-email';
export {
  sendBrandUnderReview,
  type SendBrandUnderReviewInput,
  type SendBrandUnderReviewResult,
} from './send-brand-under-review';
export {
  sendBrandClarifyingQuestions,
  findClarifyingLedger,
  type SendBrandClarifyingQuestionsInput,
  type SendBrandClarifyingQuestionsResult,
} from './send-brand-clarifying-questions';
export {
  agencySuffixFor,
  brandUnderReviewHtml,
  brandUnderReviewSubject,
  brandUnderReviewText,
} from './templates/brand-under-review';
export {
  brandClarifyingQuestionsHtml,
  brandClarifyingQuestionsSubject,
  brandClarifyingQuestionsText,
} from './templates/brand-clarifying-questions';
export {
  magicLinkHtml,
  magicLinkSubject,
  magicLinkText,
  type MagicLinkParams,
} from './templates/magic-link';
