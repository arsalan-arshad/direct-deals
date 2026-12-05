/**
 * Welcome email after first successful sign-up.
 */
import { wrapTransactionalEmail } from './layout';

export function welcomeSubject(): string {
  return 'Welcome to Direct Deals';
}

export function welcomeText(params: { appOrigin: string }): string {
  return `Welcome to Direct Deals.

Finish setting up your creator page or agency:
${params.appOrigin}/onboarding

Questions? hello@arsalandev.studio

— Direct Deals
`;
}

export function welcomeHtml(params: { appOrigin: string }): string {
  return wrapTransactionalEmail({
    preheader: 'Finish setting up your Direct Deals account',
    siteUrlHint: `${params.appOrigin}/onboarding`,
    bodyHtml: [
      '<p>Welcome to Direct Deals.</p>',
      '<p>Finish setting up your creator page or agency so brands can send screened briefs.</p>',
    ].join(''),
    cta: { href: `${params.appOrigin}/onboarding`, label: 'Get started' },
  });
}
