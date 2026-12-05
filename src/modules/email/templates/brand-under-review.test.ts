import { describe, expect, it } from 'vitest';

import {
  agencySuffixFor,
  brandUnderReviewHtml,
  brandUnderReviewSubject,
  brandUnderReviewText,
} from './brand-under-review';

describe('E2 brand under review template', () => {
  it('builds subject and text without creator contact details', () => {
    const subject = brandUnderReviewSubject('Alex Sample');
    expect(subject).toContain('Alex Sample');
    expect(subject.toLowerCase()).not.toContain('@');

    const text = brandUnderReviewText({
      contactName: 'Sam',
      creatorDisplayName: 'Alex Sample',
      agencySuffix: ' and Sample Talent',
      statusUrl: 'https://deals.example/brief-status/tok',
    });
    expect(text).toContain('under review');
    expect(text).toContain('https://deals.example/brief-status/tok');
    expect(text).not.toMatch(/creator@/i);
  });

  it('escapes HTML dynamic values', () => {
    const html = brandUnderReviewHtml({
      contactName: '<script>',
      creatorDisplayName: 'Alex & Co',
      agencySuffix: '',
      statusUrl: 'https://deals.example/x',
    });
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('Alex &amp; Co');
    expect(html).not.toContain('<script>');
  });

  it('agency suffix helper', () => {
    expect(agencySuffixFor(null)).toBe('');
    expect(agencySuffixFor('Sample Talent')).toBe(' and Sample Talent');
  });
});
