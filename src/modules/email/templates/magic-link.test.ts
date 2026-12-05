import { describe, expect, it } from 'vitest';

import { magicLinkHtml, magicLinkSubject, magicLinkText } from './magic-link';

describe('E1 magic link template', () => {
  it('matches docs/EMAILS.md subject and body shape', () => {
    expect(magicLinkSubject()).toBe('Sign in to Direct Deals');

    const text = magicLinkText({
      magicLinkUrl: 'https://deals.example/api/auth/callback/resend?token=abc',
      expiryMinutes: 30,
    });
    expect(text).toContain('sign in to Direct Deals');
    expect(text).toContain('expires in 30 minutes');
    expect(text).toContain('https://deals.example/api/auth/callback/resend?token=abc');
  });

  it('escapes HTML dynamic values', () => {
    const html = magicLinkHtml({
      magicLinkUrl: 'https://deals.example/x?a="b"&c=<d>',
      expiryMinutes: 15,
    });
    expect(html).toContain('&quot;');
    expect(html).toContain('&lt;d&gt;');
    expect(html).toContain('15');
    expect(html).not.toContain('<d>');
  });
});
