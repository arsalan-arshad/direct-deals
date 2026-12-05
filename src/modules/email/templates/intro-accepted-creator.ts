/**
 * E7 — Creator / agency: accepted intro with brand contacts (docs/EMAILS.md).
 */
import { escapeHtml } from '../escape-html';
import {
  emailDetailRows,
  emailParagraph,
  emailTextLink,
  wrapTransactionalEmail,
} from './layout';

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
  return wrapTransactionalEmail({
    preheader: `Contact details for ${params.brandName}`,
    siteUrlHint: params.brandWebsiteUrl,
    bodyHtml: [
      emailParagraph(`Hi ${recipientName},`),
      emailParagraph(
        `You accepted a brief from ${brandName}. Here are their contact details so you can continue directly:`,
      ),
      emailParagraph(
        `${contactName} · ${emailTextLink(`mailto:${params.contactEmail}`, params.contactEmail)}`,
      ),
      emailDetailRows([
        {
          label: 'Website',
          valueHtml: emailTextLink(params.brandWebsiteUrl),
        },
      ]),
      emailParagraph('<strong style="font-weight:600;">Brief summary</strong>'),
      emailDetailRows([
        {
          label: 'Package',
          valueHtml: escapeHtml(params.packageTitleOrNotSure),
        },
        {
          label: 'Dates',
          valueHtml: escapeHtml(params.campaignDatesOrFlexible),
        },
        {
          label: 'Budget range',
          valueHtml: escapeHtml(params.budgetRangeLabel),
        },
      ]),
    ].join('\n'),
  });
}
