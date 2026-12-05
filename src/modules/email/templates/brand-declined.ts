/**
 * E8 — Brand: polite decline (docs/EMAILS.md). No reasons, scores, or no-go.
 */
import { escapeHtml } from '../escape-html';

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
  return `<!DOCTYPE html>
<html lang="en">
<body style="font-family: system-ui, sans-serif; line-height: 1.5; color: #1F2A44;">
  <p>Hi ${contactName},</p>
  <p>Thank you for your interest in working with ${creatorDisplayName}. After reviewing your brief,
  they're not able to move forward with it at this time.</p>
  <p>We appreciate you reaching out and wish you all the best with your campaign.</p>
  <p>Direct Deals</p>
</body>
</html>`;
}
