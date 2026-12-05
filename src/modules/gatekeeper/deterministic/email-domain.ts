/**
 * Email domain vs website host + free-mail list (docs/GATEKEEPER_SCREENING.md §4).
 */
import type { CheckResult } from '../types';

/** Common free / consumer mail providers. Small brands often use these — warn only. */
export const FREE_MAIL_DOMAINS = new Set([
  'gmail.com',
  'googlemail.com',
  'outlook.com',
  'hotmail.com',
  'live.com',
  'msn.com',
  'yahoo.com',
  'ymail.com',
  'icloud.com',
  'me.com',
  'mac.com',
  'aol.com',
  'proton.me',
  'protonmail.com',
  'pm.me',
  'mail.com',
  'gmx.com',
  'gmx.net',
  'zoho.com',
  'yandex.com',
  'yandex.ru',
]);

/** Strip leading www. and lowercase. */
export function normaliseHost(host: string): string {
  const h = host.trim().toLowerCase().replace(/\.$/, '');
  return h.startsWith('www.') ? h.slice(4) : h;
}

/**
 * Rough registrable domain: last two labels, or last three for known multi-part TLDs.
 * Good enough for MVP without a PSL dependency.
 */
export function registrableDomain(host: string): string {
  const normalised = normaliseHost(host);
  const parts = normalised.split('.').filter(Boolean);
  if (parts.length <= 2) return normalised;

  const multiPartTlds = new Set([
    'co.uk',
    'com.au',
    'co.nz',
    'com.br',
    'co.jp',
    'co.in',
    'org.uk',
    'net.au',
  ]);
  const lastTwo = parts.slice(-2).join('.');
  if (multiPartTlds.has(lastTwo) && parts.length >= 3) {
    return parts.slice(-3).join('.');
  }
  return lastTwo;
}

export function hostFromUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return normaliseHost(parsed.hostname);
  } catch {
    return null;
  }
}

export function isFreeMailDomain(domain: string): boolean {
  return FREE_MAIL_DOMAINS.has(normaliseHost(domain));
}

export function checkFreeMail(emailDomain: string): CheckResult {
  return isFreeMailDomain(emailDomain) ? 'warn' : 'pass';
}

export function checkEmailDomainMatch(
  emailDomain: string,
  websiteUrl: string,
): CheckResult {
  const emailReg = registrableDomain(emailDomain);
  const host = hostFromUrl(websiteUrl);
  if (!emailReg || !host) return 'unknown';
  if (isFreeMailDomain(emailReg)) return 'unknown';
  const siteReg = registrableDomain(host);
  if (!siteReg) return 'unknown';
  return emailReg === siteReg ? 'pass' : 'warn';
}
