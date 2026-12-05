/**
 * E4 / E5 — Creator / agency: new brief (docs/EMAILS.md).
 * No brand contact name or email.
 */
import { escapeHtml } from '../escape-html';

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
  const brandName = escapeHtml(params.brandName);
  const brandWebsiteUrl = escapeHtml(params.brandWebsiteUrl);
  const creatorDisplayName = escapeHtml(params.creatorDisplayName);
  const packageTitleOrNotSure = escapeHtml(params.packageTitleOrNotSure);
  const campaignDatesOrFlexible = escapeHtml(params.campaignDatesOrFlexible);
  const budgetRangeLabel = escapeHtml(params.budgetRangeLabel);
  const scoreOrUnavailable = escapeHtml(params.scoreOrUnavailable);
  const summary = escapeHtml(params.summary);
  const flagsLine = escapeHtml(params.flagsLine.trim());
  const dashboardBriefUrl = escapeHtml(params.dashboardBriefUrl);
  const flagsBlock = flagsLine
    ? `<p>${flagsLine}</p>`
    : '';
  return `<!DOCTYPE html>
<html lang="en">
<body style="font-family: system-ui, sans-serif; line-height: 1.5; color: #1F2A44;">
  <p>Hi ${recipientName},</p>
  <p>A new brief has arrived for ${creatorDisplayName}.</p>
  <p>
    Brand: ${brandName}<br />
    Website: <a href="${brandWebsiteUrl}">${brandWebsiteUrl}</a><br />
    Package: ${packageTitleOrNotSure}<br />
    Dates: ${campaignDatesOrFlexible}<br />
    Budget range: ${budgetRangeLabel}
  </p>
  <p>Gatekeeper: ${scoreOrUnavailable} · ${summary}</p>
  ${flagsBlock}
  <p>Open the brief:<br />
  <a href="${dashboardBriefUrl}">${dashboardBriefUrl}</a></p>
  <p>Contact details are shared with both sides only after you accept.</p>
  <p>Direct Deals</p>
</body>
</html>`;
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
