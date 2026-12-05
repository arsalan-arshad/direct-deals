import { describe, expect, it } from 'vitest';

import {
  checkEmailDomainMatch,
  checkFreeMail,
  isFreeMailDomain,
  registrableDomain,
} from './email-domain';

describe('email-domain', () => {
  it('detects free-mail providers', () => {
    expect(isFreeMailDomain('gmail.com')).toBe(true);
    expect(checkFreeMail('Gmail.com')).toBe('warn');
    expect(checkFreeMail('harbourswim.example')).toBe('pass');
  });

  it('computes registrable domains', () => {
    expect(registrableDomain('www.harbourswim.example')).toBe('harbourswim.example');
    expect(registrableDomain('shop.brand.co.uk')).toBe('brand.co.uk');
  });

  it('matches email domain to website host', () => {
    expect(
      checkEmailDomainMatch('sam@harbourswim.example'.split('@')[1]!, 'https://www.harbourswim.example'),
    ).toBe('pass');
    expect(checkEmailDomainMatch('team@other.example', 'https://harbourswim.example')).toBe(
      'warn',
    );
    expect(checkEmailDomainMatch('gmail.com', 'https://harbourswim.example')).toBe(
      'unknown',
    );
  });
});
