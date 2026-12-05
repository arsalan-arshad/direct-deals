/**
 * E7 — Creator / agency: accepted intro with brand contacts (docs/EMAILS.md).
 */
import { escapeHtml } from '../escape-html';

export type IntroAcceptedCreatorParams = {
  recipientName: string;
  brandName: string;
  contactName: string;
  contactEmail: string;
  brandWebsiteUrl: string;
  packageTitleOrNotSure: string;
  campaignDatesOrFlexible: string;
  budgetRangeLabel: string;
};

export function introAcceptedCreatorSubject(brandName: string): string {
  return `You accepted ${brandName}'s brief: contact details`;
}

export function introAcceptedCreatorText(
  params: IntroAcceptedCreatorParams,
): string {
  return `Hi ${params.recipientName},

You accepted a brief from ${params.brandName}. Here are their contact details so you can continue directly:

${params.contactName} · ${params.contactEmail}
Website: ${params.brandWebsiteUrl}

Brief summary
Package:      ${params.packageTitleOrNotSure}
Dates:        ${params.campaignDatesOrFlexible}
Budget range: ${params.budgetRangeLabel}

Direct Deals
`;
}

export function introAcceptedCreatorHtml(
  params: IntroAcceptedCreatorParams,
): string {
  const recipientName = escapeHtml(params.recipientName);
  const brandName = escapeHtml(params.brandName);
  const contactName = escapeHtml(params.contactName);
  const contactEmail = escapeHtml(params.contactEmail);
  const brandWebsiteUrl = escapeHtml(params.brandWebsiteUrl);
  const packageTitleOrNotSure = escapeHtml(params.packageTitleOrNotSure);
  const campaignDatesOrFlexible = escapeHtml(params.campaignDatesOrFlexible);
  const budgetRangeLabel = escapeHtml(params.budgetRangeLabel);
  return `<!DOCTYPE html>
<html lang="en">
<body style="font-family: system-ui, sans-serif; line-height: 1.5; color: #1F2A44;">
  <p>Hi ${recipientName},</p>
  <p>You accepted a brief from ${brandName}. Here are their contact details so you can continue directly:</p>
  <p>${contactName} · <a href="mailto:${contactEmail}">${contactEmail}</a><br />
  Website: <a href="${brandWebsiteUrl}">${brandWebsiteUrl}</a></p>
  <p>Brief summary<br />
  Package: ${packageTitleOrNotSure}<br />
  Dates: ${campaignDatesOrFlexible}<br />
  Budget range: ${budgetRangeLabel}</p>
  <p>Direct Deals</p>
</body>
</html>`;
}
