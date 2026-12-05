/**
 * E8 — Brand: polite decline (docs/EMAILS.md). No reasons, scores, or no-go.
 */
import { escapeHtml } from '../escape-html';
import { emailParagraph, wrapTransactionalEmail } from './layout';

export type BrandDeclinedParams = {
  contactName: string;
  creatorDisplayName: string;
};

export function brandDeclinedSubject(creatorDisplayName: string): string {
  return `Update on your brief to ${creatorDisplayName}`;
}

export function brandDeclinedText(params: BrandDeclinedParams): string {
  return `Hi ${params.contactName},

Thank you for your interest in working with ${params.creatorDisplayName}. After reviewing your brief,
they're not able to move forward with it at this time.

We appreciate you reaching out and wish you all the best with your campaign.

Direct Deals
`;
}

export function brandDeclinedHtml(params: BrandDeclinedParams): string {
  const contactName = escapeHtml(params.contactName);
  const creatorDisplayName = escapeHtml(params.creatorDisplayName);
  return wrapTransactionalEmail({
    preheader: `Update on your brief to ${params.creatorDisplayName}`,
    bodyHtml: [
      emailParagraph(`Hi ${contactName},`),
      emailParagraph(
        `Thank you for your interest in working with ${creatorDisplayName}. After reviewing your brief, they're not able to move forward with it at this time.`,
      ),
      emailParagraph(
        'We appreciate you reaching out and wish you all the best with your campaign.',
      ),
    ].join('\n'),
  });
}
