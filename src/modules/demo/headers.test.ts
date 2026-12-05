import { describe, expect, it } from 'vitest';

import { DEMO_CACHE_CONTROL, DEMO_ROBOTS_DIRECTIVE, demoResponseHeaders } from './headers';

describe('demoResponseHeaders', () => {
  it('sets noindex robots and private cache', () => {
    expect(demoResponseHeaders()).toEqual({
      'X-Robots-Tag': DEMO_ROBOTS_DIRECTIVE,
      'Cache-Control': DEMO_CACHE_CONTROL,
    });
    expect(DEMO_ROBOTS_DIRECTIVE).toBe('noindex, nofollow, noarchive');
    expect(DEMO_CACHE_CONTROL).toBe('private, no-store');
  });
});
