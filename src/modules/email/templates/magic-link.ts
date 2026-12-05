/**
 * E1 — Magic link sign-in (docs/EMAILS.md).
 * Escape dynamic values for HTML. Domain module: no Next.js imports.
 */
import { escapeHtml } from '../escape-html';
import {
  emailParagraph,
  wrapTransactionalEmail,
} from './layout';

export type MagicLinkParams = {
  magicLinkUrl: string;
  expiryMinutes: number;
};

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
  const expiryMinutes = escapeHtml(String(params.expiryMinutes));
  return wrapTransactionalEmail({
    preheader: 'Your Direct Deals sign-in link',
    siteUrlHint: params.magicLinkUrl,
    bodyHtml: [
      emailParagraph('Hi,'),
      emailParagraph('Click the button below to sign in to Direct Deals:'),
      emailParagraph(
        `This link expires in ${expiryMinutes} minutes. If you didn't request it, you can ignore this email.`,
      ),
    ].join('\n'),
    cta: { href: params.magicLinkUrl, label: 'Sign in' },
  });
}
