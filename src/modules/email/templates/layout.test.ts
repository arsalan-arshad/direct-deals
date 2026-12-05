import { describe, expect, it } from 'vitest';

import {
  EMAIL_COLORS,
  EMAIL_DEFAULT_SITE_ORIGIN,
  emailDetailRows,
  emailOrderedList,
  emailParagraph,
  emailPrivacyUrl,
  emailTextLink,
  wrapTransactionalEmail,
} from './layout';

describe('transactional email layout', () => {
  it('derives privacy URL from site hint origin', () => {
    expect(emailPrivacyUrl('https://staging.example/brief-status/abc')).toBe(
      'https://staging.example/privacy',
    );
  });

  it('falls back to planned public origin', () => {
    expect(emailPrivacyUrl()).toBe(`${EMAIL_DEFAULT_SITE_ORIGIN}/privacy`);
    expect(emailPrivacyUrl('not-a-url')).toBe(
      `${EMAIL_DEFAULT_SITE_ORIGIN}/privacy`,
    );
  });

  it('wraps body in a fluid single-column shell with brand colours', () => {
    const html = wrapTransactionalEmail({
      preheader: 'Your brief is under review',
      bodyHtml: emailParagraph('Hello <b>world</b>'),
      cta: {
        href: 'https://deals.example/status?x=<y>',
        label: 'Check status',
      },
      siteUrlHint: 'https://deals.example/status',
    });

    expect(html).toContain('<!DOCTYPE html>');
    expect(html).toContain('max-width:600px');
    expect(html).toContain(EMAIL_COLORS.paper);
    expect(html).toContain(EMAIL_COLORS.accent);
    expect(html).toContain(EMAIL_COLORS.ink);
    expect(html).toContain('Direct <span');
    expect(html).toContain('Your brief is under review');
    expect(html).toContain('Check status');
    expect(html).toContain('https://deals.example/privacy');
    expect(html).toContain('href="https://deals.example/status?x=&lt;y&gt;"');
    expect(html).not.toContain('href="https://deals.example/status?x=<y>"');
  });

  it('escapes detail labels and ordered list items', () => {
    const rows = emailDetailRows([
      { label: 'Brand <x>', valueHtml: emailTextLink('https://a.example') },
    ]);
    expect(rows).toContain('Brand &lt;x&gt;');
    expect(rows).not.toContain('Brand <x>');

    const list = emailOrderedList(['Q <script>']);
    expect(list).toContain('Q &lt;script&gt;');
    expect(list).not.toContain('<script>');
  });
});
