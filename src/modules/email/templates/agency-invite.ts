/**
 * E10 — Agency member / creator roster invite (docs/EMAILS.md).
 * Domain module: no Next.js imports.
 */
import { escapeHtml } from '../escape-html';
import { emailParagraph, wrapTransactionalEmail } from './layout';

export type AgencyInviteParams = {
  inviterName: string;
  agencyName: string;
  inviteUrl: string;
};

export function agencyInviteSubject(
  inviterName: string,
  agencyName: string,
): string {
  return `${inviterName} invited you to ${agencyName} on Direct Deals`;
}

export function agencyInviteText(params: AgencyInviteParams): string {
  const { inviterName, agencyName, inviteUrl } = params;
  return `Hi,

${inviterName} invited you to join ${agencyName} on Direct Deals.
Accept the invite:
${inviteUrl}

Direct Deals
`;
}

export function agencyInviteHtml(params: AgencyInviteParams): string {
  const inviterName = escapeHtml(params.inviterName);
  const agencyName = escapeHtml(params.agencyName);
  return wrapTransactionalEmail({
    preheader: `${params.inviterName} invited you to ${params.agencyName}`,
    siteUrlHint: params.inviteUrl,
    bodyHtml: [
      emailParagraph('Hi,'),
      emailParagraph(
        `${inviterName} invited you to join ${agencyName} on Direct Deals.`,
      ),
    ].join('\n'),
    cta: { href: params.inviteUrl, label: 'Accept invite' },
  });
}
