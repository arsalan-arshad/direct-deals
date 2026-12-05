/**
 * E2 — Brand: brief under review (docs/EMAILS.md).
 * Escape dynamic values for HTML. Domain module: no Next.js imports.
 */

export type BrandUnderReviewParams = {
  contactName: string;
  creatorDisplayName: string;
  /** ` and {agencyName}` or empty. */
  agencySuffix: string;
  statusUrl: string;
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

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
  const statusUrl = escapeHtml(params.statusUrl);
  return `<!DOCTYPE html>
<html lang="en">
<body style="font-family: system-ui, sans-serif; line-height: 1.5; color: #1F2A44;">
  <p>Hi ${contactName},</p>
  <p>Thanks for sending a brief to ${creatorDisplayName}. Your brief is under review.</p>
  <p>If we need a little more detail, we'll email you 1–2 short questions.</p>
  <p>You can check the status of your brief here:<br />
  <a href="${statusUrl}">${statusUrl}</a></p>
  <p>We only share your contact details with ${creatorDisplayName}${agencySuffix} if the brief is accepted.</p>
  <p>Direct Deals</p>
</body>
</html>`;
}

export function agencySuffixFor(agencyName: string | null | undefined): string {
  const name = agencyName?.trim();
  if (!name) return '';
  return ` and ${name}`;
}
