import { describe, expect, it } from 'vitest';

import {
  introAcceptedBrandHtml,
  introAcceptedBrandSubject,
  introAcceptedBrandText,
} from './intro-accepted-brand';

describe('E6 intro accepted brand', () => {
  it('shares creator/agency contact with brand', () => {
    const text = introAcceptedBrandText({
      contactName: 'Sam',
      creatorDisplayName: 'Alex Sample',
      agencySuffix: ' and Sample Talent',
      creatorOrAgencyContactName: 'Alex Sample',
      creatorOrAgencyContactEmail: 'alex@example.com',
      packageTitleOrNotSure: '1 Reel',
      campaignDatesOrFlexible: 'Flexible',
    });
    expect(text).toContain('alex@example.com');
    expect(introAcceptedBrandSubject('Alex Sample')).toContain('accepted');
  });

  it('escapes HTML', () => {
    const html = introAcceptedBrandHtml({
      contactName: '<x>',
      creatorDisplayName: 'A & B',
      agencySuffix: '',
      creatorOrAgencyContactName: 'Alex',
      creatorOrAgencyContactEmail: 'alex@example.com',
      packageTitleOrNotSure: 'Pkg',
      campaignDatesOrFlexible: 'Flexible',
    });
    expect(html).toContain('&lt;x&gt;');
    expect(html).toContain('A &amp; B');
  });
});
