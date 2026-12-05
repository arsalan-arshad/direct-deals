import { describe, expect, it } from 'vitest';

import { matchNoGoCategories } from './no-go-match';

describe('no-go-match', () => {
  const alcohol = {
    slug: 'alcohol',
    label: 'Alcohol',
    keywords: ['beer', 'wine', 'spirits', 'brewery'],
  };

  it('passes when no keywords match', () => {
    const result = matchNoGoCategories(
      {
        brandName: 'Harbour Swim Co',
        brandWebsiteUrl: 'https://harbourswim.example',
        productUrl: null,
        message: 'Summer swimwear launch',
      },
      [alcohol],
    );
    expect(result).toEqual({ result: 'pass', categories: [] });
  });

  it('fails on keyword in brand name', () => {
    const result = matchNoGoCategories(
      {
        brandName: 'North Ridge Brewery',
        brandWebsiteUrl: 'https://northridge.example',
        productUrl: null,
        message: 'New IPA launch',
      },
      [alcohol],
    );
    expect(result.result).toBe('fail');
    expect(result.categories).toContain('alcohol');
  });

  it('is case-insensitive', () => {
    const result = matchNoGoCategories(
      {
        brandName: 'Acme',
        brandWebsiteUrl: 'https://acme.example',
        productUrl: null,
        message: 'Promote our BEER festival',
      },
      [alcohol],
    );
    expect(result.result).toBe('fail');
  });
});
