export type { Mailer, SendEmailInput, SendEmailResult } from './types';
export { EMAIL_TYPE_BRAND_UNDER_REVIEW } from './types';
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
  agencySuffixFor,
  brandUnderReviewHtml,
  brandUnderReviewSubject,
  brandUnderReviewText,
} from './templates/brand-under-review';
