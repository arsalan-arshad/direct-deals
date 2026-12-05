/**
 * Page approved email (admin moderation).
 */
import { escapeHtml } from '../escape-html';
import { wrapTransactionalEmail } from './layout';

export function pageApprovedSubject(displayName: string): string {
  return `Your Direct Deals page is live — ${displayName}`;
}

export function pageApprovedText(params: {
  displayName: string;
  handle: string;
  pageUrl: string;
}): string {
  return `Hi ${params.displayName},

Your creator page @${params.handle} has been approved and is now public.

View it: ${params.pageUrl}

— Direct Deals
`;
}

export function pageApprovedHtml(params: {
  displayName: string;
  handle: string;
  pageUrl: string;
}): string {
  const name = escapeHtml(params.displayName);
  const handle = escapeHtml(params.handle);
  return wrapTransactionalEmail({
    preheader: `Your page @${params.handle} is live`,
    siteUrlHint: params.pageUrl,
    bodyHtml: [
      `<p>Hi ${name},</p>`,
      `<p>Your creator page <strong>@${handle}</strong> has been approved and is now public.</p>`,
    ].join(''),
    cta: { href: params.pageUrl, label: 'View your page' },
  });
}
