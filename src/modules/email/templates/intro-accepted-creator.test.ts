import { describe, expect, it } from 'vitest';

import {
  introAcceptedCreatorHtml,
  introAcceptedCreatorSubject,
  introAcceptedCreatorText,
} from './intro-accepted-creator';

describe('E7 intro accepted creator', () => {
  it('includes brand contact details', () => {
    const text = introAcceptedCreatorText({
      recipientName: 'Alex',
      brandName: 'Harbour Swim',
      contactName: 'Sam',
      contactEmail: 'sam@harbourswim.example',
      brandWebsiteUrl: 'https://harbourswim.example',
      packageTitleOrNotSure: '1 Reel',
      campaignDatesOrFlexible: 'Flexible',
      budgetRangeLabel: '1,000 – 2,500',
    });
    expect(text).toContain('sam@harbourswim.example');
    expect(introAcceptedCreatorSubject('Harbour Swim')).toContain(
      'contact details',
    );
  });

  it('escapes HTML', () => {
    const html = introAcceptedCreatorHtml({
      recipientName: 'Alex',
      brandName: '<b>',
      contactName: 'Sam',
      contactEmail: 'sam@harbourswim.example',
      brandWebsiteUrl: 'https://harbourswim.example',
      packageTitleOrNotSure: '1 Reel',
      campaignDatesOrFlexible: 'Flexible',
      budgetRangeLabel: 'band',
    });
    expect(html).toContain('&lt;b&gt;');
  });
});
