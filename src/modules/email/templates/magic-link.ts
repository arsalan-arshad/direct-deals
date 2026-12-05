/**
 * E1 — Magic link sign-in (docs/EMAILS.md).
 * Escape dynamic values for HTML. Domain module: no Next.js imports.
 */

export type MagicLinkParams = {
  magicLinkUrl: string;
  expiryMinutes: number;
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function magicLinkSubject(): string {
  return 'Sign in to Direct Deals';
}

export function magicLinkText(params: MagicLinkParams): string {
  const { magicLinkUrl, expiryMinutes } = params;
  return `Hi,

Click the link below to sign in to Direct Deals:
${magicLinkUrl}

This link expires in ${expiryMinutes} minutes. If you didn't request it, you can ignore this email.

Direct Deals
`;
}

export function magicLinkHtml(params: MagicLinkParams): string {
  const magicLinkUrl = escapeHtml(params.magicLinkUrl);
  const expiryMinutes = escapeHtml(String(params.expiryMinutes));
  return `<!DOCTYPE html>
<html lang="en">
<body style="font-family: system-ui, sans-serif; line-height: 1.5; color: #1F2A44;">
  <p>Hi,</p>
  <p>Click the link below to sign in to Direct Deals:</p>
  <p><a href="${magicLinkUrl}">${magicLinkUrl}</a></p>
  <p>This link expires in ${expiryMinutes} minutes. If you didn't request it, you can ignore this email.</p>
  <p>Direct Deals</p>
</body>
</html>`;
}
