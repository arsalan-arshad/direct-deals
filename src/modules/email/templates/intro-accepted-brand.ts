/**
 * E6 — Brand: accepted intro (docs/EMAILS.md).
 */
import { escapeHtml } from '../escape-html';
import { agencySuffixFor } from './brand-under-review';

export type IntroAcceptedBrandParams = {
  contactName: string;
  creatorDisplayName: string;
  agencySuffix: string;
  creatorOrAgencyContactName: string;
  creatorOrAgencyContactEmail: string;
  packageTitleOrNotSure: string;
  campaignDatesOrFlexible: string;
};

export { agencySuffixFor };

export function introAcceptedBrandSubject(creatorDisplayName: string): string {
  return `${creatorDisplayName} accepted your brief`;
}

export function introAcceptedBrandText(
  params: IntroAcceptedBrandParams,
): string {
  return `Hi ${params.contactName},

Good news: ${params.creatorDisplayName}${params.agencySuffix} accepted your brief.

You can continue the conversation directly with:
${params.creatorOrAgencyContactName} · ${params.creatorOrAgencyContactEmail}

Brief summary
Package: ${params.packageTitleOrNotSure}
Dates:   ${params.campaignDatesOrFlexible}

Direct Deals
`;
}

export function introAcceptedBrandHtml(
  params: IntroAcceptedBrandParams,
): string {
  const contactName = escapeHtml(params.contactName);
  const creatorDisplayName = escapeHtml(params.creatorDisplayName);
  const agencySuffix = escapeHtml(params.agencySuffix);
  const creatorOrAgencyContactName = escapeHtml(
    params.creatorOrAgencyContactName,
  );
  const creatorOrAgencyContactEmail = escapeHtml(
    params.creatorOrAgencyContactEmail,
  );
  const packageTitleOrNotSure = escapeHtml(params.packageTitleOrNotSure);
  const campaignDatesOrFlexible = escapeHtml(params.campaignDatesOrFlexible);
  return `<!DOCTYPE html>
<html lang="en">
<body style="font-family: system-ui, sans-serif; line-height: 1.5; color: #1F2A44;">
  <p>Hi ${contactName},</p>
  <p>Good news: ${creatorDisplayName}${agencySuffix} accepted your brief.</p>
  <p>You can continue the conversation directly with:<br />
  ${creatorOrAgencyContactName} · <a href="mailto:${creatorOrAgencyContactEmail}">${creatorOrAgencyContactEmail}</a></p>
  <p>Brief summary<br />
  Package: ${packageTitleOrNotSure}<br />
  Dates: ${campaignDatesOrFlexible}</p>
  <p>Direct Deals</p>
</body>
</html>`;
}
