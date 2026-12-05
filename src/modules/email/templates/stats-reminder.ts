/**
 * E9 — Stats reminder (docs/EMAILS.md).
 */
import { escapeHtml } from '../escape-html';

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
  const editorStatsUrl = escapeHtml(params.editorStatsUrl);
  return `<!DOCTYPE html>
<html lang="en">
<body style="font-family: system-ui, sans-serif; line-height: 1.5; color: #1F2A44;">
  <p>Hi ${recipientName},</p>
  <p>Some stats on ${creatorDisplayName}'s page were last updated on ${oldestStatDate}, more than 30 days ago.
  Keeping them current helps brands trust the page.</p>
  <p>Update stats:<br />
  <a href="${editorStatsUrl}">${editorStatsUrl}</a></p>
  <p>Direct Deals</p>
</body>
</html>`;
}
