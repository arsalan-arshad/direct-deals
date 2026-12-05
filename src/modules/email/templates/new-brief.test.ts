import { describe, expect, it } from 'vitest';

import {
  formatFlagsLine,
  newBriefHtml,
  newBriefSubject,
  newBriefText,
} from './new-brief';

const base = {
  recipientName: 'Alex',
  brandName: 'Harbour Swim',
  brandWebsiteUrl: 'https://harbourswim.example',
  creatorDisplayName: 'Alex Sample',
  packageTitleOrNotSure: '1 Reel + 3 Stories',
  campaignDatesOrFlexible: 'Flexible',
  budgetRangeLabel: '1,000 – 2,500',
  scoreOrUnavailable: '82',
  summary: 'Serious, fits, budget OK',
  flagsLine: '',
  dashboardBriefUrl: 'https://deals.example/dashboard/briefs/abc',
};

describe('E4/E5 new brief template', () => {
  it('excludes brand contact details', () => {
    const text = newBriefText(base);
    expect(text).toContain('Harbour Swim');
    expect(text).not.toMatch(/sam@/i);
    expect(text).not.toMatch(/contact name/i);
    expect(newBriefSubject('Harbour Swim', 'Alex Sample')).toContain(
      'Harbour Swim',
    );
  });

  it('includes flags line when present', () => {
    const text = newBriefText({
      ...base,
      flagsLine: 'Flags: no-go conflict (alcohol)',
    });
    expect(text).toContain('Flags: no-go conflict (alcohol)');
  });

  it('escapes HTML', () => {
    const html = newBriefHtml({
      ...base,
      brandName: '<script>',
      summary: 'A & B',
    });
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('A &amp; B');
  });

  it('formats flags helper', () => {
    expect(formatFlagsLine([])).toBe('');
    expect(formatFlagsLine(['no_go_conflict'], ['alcohol'])).toBe(
      'Flags: no-go conflict (alcohol)',
    );
  });
});
