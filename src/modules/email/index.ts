export type { Mailer, SendEmailInput, SendEmailResult } from './types';
export {
  EMAIL_TYPE_AUTH_MAGIC_LINK,
  EMAIL_TYPE_BRAND_UNDER_REVIEW,
  EMAIL_TYPE_BRAND_CLARIFYING_QUESTIONS,
  EMAIL_TYPE_CREATOR_NEW_BRIEF,
  EMAIL_TYPE_AGENCY_NEW_BRIEF,
  EMAIL_TYPE_INTRO_ACCEPTED_BRAND,
  EMAIL_TYPE_INTRO_ACCEPTED_CREATOR,
  EMAIL_TYPE_BRAND_DECLINED,
  EMAIL_TYPE_STATS_REMINDER,
  EMAIL_TYPE_AGENCY_INVITE,
  EMAIL_TYPE_CREATOR_LINK_INVITE,
  EMAIL_TYPE_WELCOME,
  EMAIL_TYPE_PAGE_APPROVED,
  EMAIL_TYPE_PAGE_REJECTED,
} from './types';
export { createMailer } from './create-mailer';
export { createConsoleMailer } from './console-mailer';
export { createResendMailer } from './resend-mailer';
export { maskEmail } from './mask-email';
export { escapeHtml } from './escape-html';
export {
  EMAIL_COLORS,
  EMAIL_DEFAULT_SITE_ORIGIN,
  emailPrivacyUrl,
  wrapTransactionalEmail,
} from './templates/layout';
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
  sendNewBriefNotifications,
  type SendNewBriefNotificationsInput,
  type SendNewBriefNotificationsResult,
} from './send-new-brief-notifications';
export { sendIntroAcceptedEmails } from './send-intro-emails';
export { sendBrandDeclined } from './send-brand-declined';
export {
  sendStatsReminder,
  type SendStatsReminderInput,
  type SendStatsReminderResult,
} from './send-stats-reminder';
export {
  sendWelcomeEmail,
  type SendWelcomeInput,
  type SendWelcomeResult,
} from './send-welcome';
export {
  clearPageApprovedLedgerForCreator,
  clearPageRejectedLedgerForCreator,
  sendPageApprovedEmail,
  sendPageRejectedEmail,
} from './send-page-moderation-email';
export {
  runWeeklyStatsReminders,
  type RunWeeklyStatsRemindersResult,
} from './run-weekly-stats-reminders';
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
export {
  formatFlagsLine,
  newBriefHtml,
  newBriefSubject,
  newBriefText,
} from './templates/new-brief';
export {
  introAcceptedBrandHtml,
  introAcceptedBrandSubject,
  introAcceptedBrandText,
} from './templates/intro-accepted-brand';
export {
  introAcceptedCreatorHtml,
  introAcceptedCreatorSubject,
  introAcceptedCreatorText,
} from './templates/intro-accepted-creator';
export {
  brandDeclinedHtml,
  brandDeclinedSubject,
  brandDeclinedText,
} from './templates/brand-declined';
export {
  statsReminderHtml,
  statsReminderSubject,
  statsReminderText,
  type StatsReminderParams,
} from './templates/stats-reminder';
export {
  agencyInviteHtml,
  agencyInviteSubject,
  agencyInviteText,
  type AgencyInviteParams,
} from './templates/agency-invite';
export {
  suppressionIntentsFromResendEvent,
  type SuppressionIntent,
  type SuppressionReason,
} from './resend-webhook';
export {
  applyEmailSuppression,
  applyEmailSuppressions,
  type ApplySuppressionResult,
} from './apply-suppression';
