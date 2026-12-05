import { describe, expect, it } from 'vitest';

import { keywordMatches, matchNoGoCategories } from './no-go-match';

describe('no-go-match', () => {
  const alcohol = {
    slug: 'alcohol',
    label: 'Alcohol',
    keywords: ['beer', 'wine', 'spirits', 'brewery'],
  };

  const political = {
    slug: 'political',
    label: 'Political campaigns',
    keywords: ['election', 'ballot', 'political party'],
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

  it('does not match free-text message by default (campaign dates)', () => {
    const result = matchNoGoCategories(
      {
        brandName: 'Acme Widgets',
        brandWebsiteUrl: 'https://acme.example',
        productUrl: null,
        message: 'Our campaign dates are flexible in March.',
      },
      [
        {
          slug: 'political',
          label: 'Political',
          keywords: ['campaign', 'party', 'election'],
        },
      ],
    );
    expect(result).toEqual({ result: 'pass', categories: [] });
  });

  it('can include message when opted in', () => {
    const result = matchNoGoCategories(
      {
        brandName: 'Acme',
        brandWebsiteUrl: 'https://acme.example',
        productUrl: null,
        message: 'Promote our BEER festival',
      },
      [alcohol],
      { includeMessage: true },
    );
    expect(result.result).toBe('fail');
  });

  it('uses word boundaries (non-alcoholic does not match alcohol)', () => {
    expect(keywordMatches('non-alcoholic drinks', 'alcohol')).toBe(false);
    expect(keywordMatches('craft beer shop', 'beer')).toBe(true);
  });

  it('matches multi-word political party on brand name', () => {
    const result = matchNoGoCategories(
      {
        brandName: 'Local Political Party Store',
        brandWebsiteUrl: 'https://example.com',
        productUrl: null,
        message: null,
      },
      [political],
    );
    expect(result.result).toBe('fail');
  });
});
