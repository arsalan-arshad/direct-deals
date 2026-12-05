/**
 * Page rejected email (admin moderation with reason).
 */
import { escapeHtml } from '../escape-html';
import { wrapTransactionalEmail } from './layout';

export function pageRejectedSubject(displayName: string): string {
  return `Update on your Direct Deals page — ${displayName}`;
}

export function pageRejectedText(params: {
  displayName: string;
  handle: string;
  reason: string;
  appOrigin: string;
}): string {
  return `Hi ${params.displayName},

We could not approve your creator page @${params.handle} yet.

Reason: ${params.reason}

You can update your page from the dashboard and request another review by writing to hello@arsalandev.studio.

Dashboard: ${params.appOrigin}/dashboard

— Direct Deals
`;
}

export function pageRejectedHtml(params: {
  displayName: string;
  handle: string;
  reason: string;
  appOrigin: string;
}): string {
  const name = escapeHtml(params.displayName);
  const handle = escapeHtml(params.handle);
  const reason = escapeHtml(params.reason);
  return wrapTransactionalEmail({
    preheader: `Update on @${params.handle}`,
    siteUrlHint: `${params.appOrigin}/dashboard`,
    bodyHtml: [
      `<p>Hi ${name},</p>`,
      `<p>We could not approve your creator page <strong>@${handle}</strong> yet.</p>`,
      `<p><strong>Reason:</strong> ${reason}</p>`,
      `<p>Update your page from the dashboard, or write to hello@arsalandev.studio.</p>`,
    ].join(''),
    cta: { href: `${params.appOrigin}/dashboard`, label: 'Open dashboard' },
  });
}
