/**
 * E2 — Brand: brief under review (docs/EMAILS.md).
 * Escape dynamic values for HTML. Domain module: no Next.js imports.
 */
import { escapeHtml } from '../escape-html';
import { emailParagraph, wrapTransactionalEmail } from './layout';

export type BrandUnderReviewParams = {
  contactName: string;
  creatorDisplayName: string;
  /** ` and {agencyName}` or empty. */
  agencySuffix: string;
  statusUrl: string;
};

export function brandUnderReviewSubject(creatorDisplayName: string): string {
  return `Your brief to ${creatorDisplayName} is under review`;
}

export function brandUnderReviewText(params: BrandUnderReviewParams): string {
  const { contactName, creatorDisplayName, agencySuffix, statusUrl } = params;
  return `Hi ${contactName},

Thanks for sending a brief to ${creatorDisplayName}. Your brief is under review.

If we need a little more detail, we'll email you 1–2 short questions.

You can check the status of your brief here:
${statusUrl}

We only share your contact details with ${creatorDisplayName}${agencySuffix} if the brief is accepted.

Direct Deals
`;
}

export function brandUnderReviewHtml(params: BrandUnderReviewParams): string {
  const contactName = escapeHtml(params.contactName);
  const creatorDisplayName = escapeHtml(params.creatorDisplayName);
  const agencySuffix = escapeHtml(params.agencySuffix);
  return wrapTransactionalEmail({
    preheader: `Your brief to ${params.creatorDisplayName} is under review`,
    siteUrlHint: params.statusUrl,
    bodyHtml: [
      emailParagraph(`Hi ${contactName},`),
      emailParagraph(
        `Thanks for sending a brief to ${creatorDisplayName}. Your brief is under review.`,
      ),
      emailParagraph(
        "If we need a little more detail, we'll email you 1–2 short questions.",
      ),
      emailParagraph(
        `We only share your contact details with ${creatorDisplayName}${agencySuffix} if the brief is accepted.`,
      ),
    ].join('\n'),
    cta: { href: params.statusUrl, label: 'Check brief status' },
  });
}

export function agencySuffixFor(agencyName: string | null | undefined): string {
  const name = agencyName?.trim();
  if (!name) return '';
  return ` and ${name}`;
}
