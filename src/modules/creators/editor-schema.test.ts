import { describe, expect, it } from 'vitest';

import {
  creatorProfilePatchSchema,
  creatorStatsPutSchema,
  creatorVisibilityPatchSchema,
  noGoPutSchema,
  packageCreateSchema,
  pastBrandsPutSchema,
} from './editor-schema';

describe('creatorProfilePatchSchema', () => {
  it('accepts photo URL or path', () => {
    expect(
      creatorProfilePatchSchema.parse({ photoUrl: 'https://cdn.example/a.jpg' })
        .photoUrl,
    ).toBe('https://cdn.example/a.jpg');
    expect(
      creatorProfilePatchSchema.parse({ photoUrl: '/brand/logo-mark.svg' })
        .photoUrl,
    ).toBe('/brand/logo-mark.svg');
  });

  it('rejects bare hostnames without scheme', () => {
    expect(
      creatorProfilePatchSchema.safeParse({ photoUrl: 'cdn.example/a.jpg' })
        .success,
    ).toBe(false);
  });
});

describe('creatorStatsPutSchema', () => {
  it('requires follower count when visible', () => {
    const bad = creatorStatsPutSchema.safeParse({
      stats: [{ platform: 'instagram', isVisible: true, followerCount: null }],
    });
    expect(bad.success).toBe(false);
  });

  it('allows not-visible without a count', () => {
    const ok = creatorStatsPutSchema.parse({
      stats: [{ platform: 'tiktok', isVisible: false, followerCount: null }],
    });
    expect(ok.stats[0]?.isVisible).toBe(false);
  });
});

describe('packageCreateSchema', () => {
  it('requires startingFromLabel for starting_from mode', () => {
    expect(
      packageCreateSchema.safeParse({
        title: '1 Reel',
        displayMode: 'starting_from',
      }).success,
    ).toBe(false);
    expect(
      packageCreateSchema.parse({
        title: '1 Reel',
        displayMode: 'starting_from',
        startingFromLabel: 'AUD 1,500',
      }).startingFromLabel,
    ).toBe('AUD 1,500');
  });
});

describe('pastBrandsPutSchema / noGoPutSchema / visibility', () => {
  it('parses past brands list', () => {
    const ok = pastBrandsPutSchema.parse({
      pastBrands: [{ name: 'Example Tea Co', linkUrl: 'https://tea.example' }],
    });
    expect(ok.pastBrands).toHaveLength(1);
  });

  it('requires category or custom label for no-go', () => {
    expect(
      noGoPutSchema.safeParse({ entries: [{ isPublic: true }] }).success,
    ).toBe(false);
  });

  it('requires at least one visibility field', () => {
    expect(creatorVisibilityPatchSchema.safeParse({}).success).toBe(false);
    expect(
      creatorVisibilityPatchSchema.parse({ visibility: 'live' }).visibility,
    ).toBe('live');
  });
});
