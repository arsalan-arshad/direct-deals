import { describe, expect, it } from 'vitest';

import {
  buildPublicCreatorPageView,
  formatDisplayDate,
  formatFollowerDisplay,
  formatPackagePriceLabel,
  isPubliclyRoutableVisibility,
  pickStatsLastUpdatedAt,
  platformLabel,
  sortPlatforms,
  type PublicCreatorPageSource,
} from './public-page';

describe('isPubliclyRoutableVisibility', () => {
  it('allows live and unlisted only', () => {
    expect(isPubliclyRoutableVisibility('live')).toBe(true);
    expect(isPubliclyRoutableVisibility('unlisted')).toBe(true);
    expect(isPubliclyRoutableVisibility('draft')).toBe(false);
    expect(isPubliclyRoutableVisibility('pending_review')).toBe(false);
    expect(isPubliclyRoutableVisibility('demo_private')).toBe(false);
  });
});

describe('formatFollowerDisplay', () => {
  it('shows Not visible when hidden or null', () => {
    expect(formatFollowerDisplay(12_500, false)).toEqual({
      text: 'Not visible',
      isNotVisible: true,
    });
    expect(formatFollowerDisplay(null, true)).toEqual({
      text: 'Not visible',
      isNotVisible: true,
    });
    expect(formatFollowerDisplay(undefined, true)).toEqual({
      text: 'Not visible',
      isNotVisible: true,
    });
  });

  it('formats visible counts and never invents zero for unknown', () => {
    expect(formatFollowerDisplay(12_500, true, 'en-US').text).toBe('12,500');
    expect(formatFollowerDisplay(0, true, 'en-US')).toEqual({
      text: '0',
      isNotVisible: false,
    });
  });
});

describe('formatPackagePriceLabel', () => {
  it('renders starting from or request a quote', () => {
    expect(formatPackagePriceLabel('starting_from', 'AUD 1,500')).toBe(
      'Starting from AUD 1,500',
    );
    expect(formatPackagePriceLabel('request_quote', null)).toBe('Request a quote');
    expect(formatPackagePriceLabel('starting_from', '  ')).toBe('Starting from —');
  });
});

describe('pickStatsLastUpdatedAt / formatDisplayDate', () => {
  it('picks the most recent date', () => {
    const a = new Date('2026-11-01T00:00:00Z');
    const b = new Date('2026-12-02T00:00:00Z');
    expect(pickStatsLastUpdatedAt([a, null, b])?.toISOString()).toBe(b.toISOString());
    expect(pickStatsLastUpdatedAt([null, undefined])).toBeNull();
  });

  it('formats UTC display dates in docs style', () => {
    expect(formatDisplayDate(new Date('2026-12-02T12:00:00Z'))).toBe('2 Dec 2026');
  });
});

describe('platformLabel / sortPlatforms', () => {
  it('labels and orders common platforms', () => {
    expect(platformLabel('instagram')).toBe('Instagram');
    expect(platformLabel('tiktok')).toBe('TikTok');
    const sorted = sortPlatforms([
      { platform: 'youtube' as const },
      { platform: 'instagram' as const },
      { platform: 'tiktok' as const },
    ]);
    expect(sorted.map((s) => s.platform)).toEqual(['instagram', 'tiktok', 'youtube']);
  });
});

function sampleSource(
  overrides: Partial<PublicCreatorPageSource> = {},
): PublicCreatorPageSource {
  return {
    id: '11111111-1111-1111-1111-111111111111',
    handle: 'alexsample',
    displayName: 'Alex Sample',
    photoUrl: '/brand/logo-mark.svg',
    bio: 'Fictional lifestyle creator.',
    niche: 'Lifestyle',
    bookMeFor: ['Reels', 'Stories'],
    locationLabel: 'Example City',
    currency: 'AUD',
    visibility: 'live',
    briefsEnabled: true,
    managedBy: { name: 'Sample Talent', websiteUrl: 'https://sample-talent.example' },
    stats: [
      {
        platform: 'instagram',
        followerCount: 12_500,
        isVisible: true,
        profileUrl: null,
        statUpdatedAt: new Date('2026-12-01T00:00:00Z'),
      },
      {
        platform: 'tiktok',
        followerCount: null,
        isVisible: false,
        profileUrl: null,
        statUpdatedAt: null,
      },
    ],
    pastBrands: [
      { name: 'Example Tea Co', logoUrl: null, linkUrl: null, sortOrder: 0 },
    ],
    packages: [
      {
        id: '22222222-2222-2222-2222-222222222222',
        title: '1 Reel + 3 Stories',
        description: 'Fictional package.',
        displayMode: 'request_quote',
        startingFromLabel: null,
        isActive: true,
        sortOrder: 0,
      },
      {
        id: '33333333-3333-3333-3333-333333333333',
        title: 'Inactive',
        description: null,
        displayMode: 'request_quote',
        startingFromLabel: null,
        isActive: false,
        sortOrder: 1,
      },
    ],
    noGoLabels: ['Alcohol', 'Gambling'],
    ...overrides,
  };
}

describe('buildPublicCreatorPageView', () => {
  it('returns null for draft and demo_private', () => {
    expect(buildPublicCreatorPageView(sampleSource({ visibility: 'draft' }))).toBeNull();
    expect(
      buildPublicCreatorPageView(sampleSource({ visibility: 'demo_private' })),
    ).toBeNull();
  });

  it('maps a live page with Not visible stats and active packages only', () => {
    const view = buildPublicCreatorPageView(sampleSource());
    expect(view).not.toBeNull();
    expect(view!.visibility).toBe('live');
    expect(view!.stats[0]?.displayValue).toBe('12,500');
    expect(view!.stats[1]?.displayValue).toBe('Not visible');
    expect(view!.statsLastUpdatedLabel).toBe('1 Dec 2026');
    expect(view!.packages).toHaveLength(1);
    expect(view!.packages[0]?.priceLabel).toBe('Request a quote');
    expect(view!.pastBrands).toHaveLength(1);
    expect(view!.noGoLabels).toEqual(['Alcohol', 'Gambling']);
    expect(view!.managedBy?.name).toBe('Sample Talent');
  });

  it('keeps unlisted as publicly routable', () => {
    const view = buildPublicCreatorPageView(sampleSource({ visibility: 'unlisted' }));
    expect(view?.visibility).toBe('unlisted');
  });
});
