/**
 * E10 — Agency member / creator roster invite (docs/EMAILS.md).
 * Domain module: no Next.js imports.
 */
import { escapeHtml } from '../escape-html';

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
  const inviteUrl = escapeHtml(params.inviteUrl);
  return `<!DOCTYPE html>
<html lang="en">
<body style="font-family: system-ui, sans-serif; line-height: 1.5; color: #1F2A44;">
  <p>Hi,</p>
  <p>${inviterName} invited you to join ${agencyName} on Direct Deals.</p>
  <p>Accept the invite:<br /><a href="${inviteUrl}">${inviteUrl}</a></p>
  <p>Direct Deals</p>
</body>
</html>`;
}
