import { describe, expect, it } from 'vitest';

import {
  findStaleStats,
  hasStaleStats,
  oldestStaleStatDate,
} from './stale-stats';

const NOW = new Date('2026-12-05T12:00:00.000Z');

describe('findStaleStats', () => {
  it('flags visible stats older than the threshold', () => {
    const stale = findStaleStats(
      [
        {
          platform: 'instagram',
          isVisible: true,
          followerCount: 1000,
          statUpdatedAt: new Date('2026-10-01T00:00:00.000Z'),
        },
        {
          platform: 'tiktok',
          isVisible: true,
          followerCount: 500,
          statUpdatedAt: new Date('2026-12-01T00:00:00.000Z'),
        },
      ],
      30,
      NOW,
    );
    expect(stale).toHaveLength(1);
    expect(stale[0]?.platform).toBe('instagram');
  });

  it('ignores not-visible and null follower rows', () => {
    expect(
      hasStaleStats(
        [
          {
            platform: 'instagram',
            isVisible: false,
            followerCount: 999,
            statUpdatedAt: new Date('2020-01-01T00:00:00.000Z'),
          },
          {
            platform: 'tiktok',
            isVisible: true,
            followerCount: null,
            statUpdatedAt: null,
          },
        ],
        30,
        NOW,
      ),
    ).toBe(false);
  });

  it('treats missing stat_updated_at as stale when visible with a count', () => {
    const stale = findStaleStats(
      [
        {
          platform: 'youtube',
          isVisible: true,
          followerCount: 10,
          statUpdatedAt: null,
        },
      ],
      30,
      NOW,
    );
    expect(stale).toHaveLength(1);
    expect(oldestStaleStatDate(stale)).toBeNull();
  });
});
