/**
 * E6 — Brand: accepted intro (docs/EMAILS.md).
 */
import { escapeHtml } from '../escape-html';
import { agencySuffixFor } from './brand-under-review';
import {
  emailDetailRows,
  emailParagraph,
  emailTextLink,
  wrapTransactionalEmail,
} from './layout';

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
  return wrapTransactionalEmail({
    preheader: `${params.creatorDisplayName} accepted your brief`,
    bodyHtml: [
      emailParagraph(`Hi ${contactName},`),
      emailParagraph(
        `Good news: ${creatorDisplayName}${agencySuffix} accepted your brief.`,
      ),
      emailParagraph('You can continue the conversation directly with:'),
      emailParagraph(
        `${creatorOrAgencyContactName} · ${emailTextLink(`mailto:${params.creatorOrAgencyContactEmail}`, params.creatorOrAgencyContactEmail)}`,
      ),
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
      ]),
    ].join('\n'),
  });
}
