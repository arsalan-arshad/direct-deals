/**
 * E4 / E5 — Creator / agency: new brief (docs/EMAILS.md).
 * No brand contact name or email.
 */
import { escapeHtml } from '../escape-html';
import {
  emailDetailRows,
  emailParagraph,
  emailTextLink,
  wrapTransactionalEmail,
} from './layout';

export type NewBriefParams = {
  recipientName: string;
  brandName: string;
  brandWebsiteUrl: string;
  creatorDisplayName: string;
  packageTitleOrNotSure: string;
  campaignDatesOrFlexible: string;
  budgetRangeLabel: string;
  scoreOrUnavailable: string;
  summary: string;
  /** Example: `Flags: no-go conflict (alcohol)` or empty. */
  flagsLine: string;
  dashboardBriefUrl: string;
};

export function newBriefSubject(
  brandName: string,
  creatorDisplayName: string,
): string {
  return `New brief from ${brandName} for ${creatorDisplayName}`;
}

export function newBriefText(params: NewBriefParams): string {
  const flags = params.flagsLine.trim()
    ? `${params.flagsLine.trim()}\n\n`
    : '';
  return `Hi ${params.recipientName},

A new brief has arrived for ${params.creatorDisplayName}.

Brand:        ${params.brandName}
Website:      ${params.brandWebsiteUrl}
Package:      ${params.packageTitleOrNotSure}
Dates:        ${params.campaignDatesOrFlexible}
Budget range: ${params.budgetRangeLabel}

Gatekeeper:   ${params.scoreOrUnavailable} · ${params.summary}
${flags}Open the brief:
${params.dashboardBriefUrl}

Contact details are shared with both sides only after you accept.

Direct Deals
`;
}

export function newBriefHtml(params: NewBriefParams): string {
  const recipientName = escapeHtml(params.recipientName);
  const creatorDisplayName = escapeHtml(params.creatorDisplayName);
  const scoreOrUnavailable = escapeHtml(params.scoreOrUnavailable);
  const summary = escapeHtml(params.summary);
  const flagsLine = params.flagsLine.trim();
  const flagsBlock = flagsLine
    ? emailParagraph(escapeHtml(flagsLine))
    : '';
  return wrapTransactionalEmail({
    preheader: `New brief from ${params.brandName} for ${params.creatorDisplayName}`,
    siteUrlHint: params.dashboardBriefUrl,
    bodyHtml: [
      emailParagraph(`Hi ${recipientName},`),
      emailParagraph(`A new brief has arrived for ${creatorDisplayName}.`),
      emailDetailRows([
        { label: 'Brand', valueHtml: escapeHtml(params.brandName) },
        {
          label: 'Website',
          valueHtml: emailTextLink(params.brandWebsiteUrl),
        },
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
        {
          label: 'Gatekeeper',
          valueHtml: `${scoreOrUnavailable} · ${summary}`,
        },
      ]),
      flagsBlock,
      emailParagraph(
        'Contact details are shared with both sides only after you accept.',
      ),
    ].join('\n'),
    cta: { href: params.dashboardBriefUrl, label: 'Open brief' },
  });
}

export function formatFlagsLine(
  flags: string[],
  noGoCategories: string[] = [],
): string {
  if (flags.length === 0) return '';
  const parts = flags.map((flag) => {
    if (flag === 'no_go_conflict' && noGoCategories.length > 0) {
      return `no-go conflict (${noGoCategories.join(', ')})`;
    }
    return flag.replace(/_/g, ' ');
  });
  return `Flags: ${parts.join('; ')}`;
}
