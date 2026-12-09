import { describe, expect, it } from 'vitest';

import { buildDemoCreatorPageView, type PublicCreatorPageSource } from './public-page';

const demoSource = (overrides: Partial<PublicCreatorPageSource> = {}): PublicCreatorPageSource => ({
  id: '00000000-0000-4000-8000-000000000099',
  handle: 'erinvholland',
  displayName: 'Erin Holland',
  photoUrl: null,
  bio: 'Australian TV host and cricket presenter',
  niche: null,
  bookMeFor: [],
  locationLabel: 'Australia',
  currency: 'AUD',
  visibility: 'demo_private',
  briefsEnabled: false,
  managedBy: { name: 'Atarimae', websiteUrl: null },
  stats: [
    {
      platform: 'instagram',
      followerCount: null,
      isVisible: false,
      profileUrl: null,
      statUpdatedAt: null,
    },
  ],
  pastBrands: [],
  packages: [
    {
      id: 'pkg-1',
      title: 'Example package: 1 Reel + 3 Stories',
      description: 'Placeholder example only — not a real package.',
      displayMode: 'request_quote',
      startingFromLabel: null,
      isActive: true,
      sortOrder: 0,
    },
  ],
  noGoLabels: [],
  ...overrides,
});

describe('buildDemoCreatorPageView', () => {
  it('builds demo pages with Not visible stats and packages', () => {
    const page = buildDemoCreatorPageView(demoSource());
    expect(page).not.toBeNull();
    expect(page?.visibility).toBe('demo_private');
    expect(page?.briefsEnabled).toBe(false);
    expect(page?.stats[0]?.displayValue).toBe('Not visible');
    expect(page?.packages[0]?.title).toContain('Example package');
    expect(page?.pastBrands).toEqual([]);
    expect(page?.managedBy?.name).toBe('Atarimae');
  });

  it('rejects non-demo visibility', () => {
    expect(buildDemoCreatorPageView(demoSource({ visibility: 'live' }))).toBeNull();
  });
});
