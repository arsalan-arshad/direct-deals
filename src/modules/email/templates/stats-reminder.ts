/**
 * E9 — Stats reminder (docs/EMAILS.md).
 */
import { escapeHtml } from '../escape-html';
import { emailParagraph, wrapTransactionalEmail } from './layout';

export type StatsReminderParams = {
  recipientName: string;
  creatorDisplayName: string;
  oldestStatDate: string;
  editorStatsUrl: string;
};

export function statsReminderSubject(): string {
  return 'Update your stats on Direct Deals';
}

export function statsReminderText(params: StatsReminderParams): string {
  return `Hi ${params.recipientName},

Some stats on ${params.creatorDisplayName}'s page were last updated on ${params.oldestStatDate}, more than 30 days ago.
Keeping them current helps brands trust the page.

Update stats:
${params.editorStatsUrl}

Direct Deals
`;
}

export function statsReminderHtml(params: StatsReminderParams): string {
  const recipientName = escapeHtml(params.recipientName);
  const creatorDisplayName = escapeHtml(params.creatorDisplayName);
  const oldestStatDate = escapeHtml(params.oldestStatDate);
  return wrapTransactionalEmail({
    preheader: `Update stats for ${params.creatorDisplayName}`,
    siteUrlHint: params.editorStatsUrl,
    bodyHtml: [
      emailParagraph(`Hi ${recipientName},`),
      emailParagraph(
        `Some stats on ${creatorDisplayName}'s page were last updated on ${oldestStatDate}, more than 30 days ago. Keeping them current helps brands trust the page.`,
      ),
    ].join('\n'),
    cta: { href: params.editorStatsUrl, label: 'Update stats' },
  });
}
