import { describe, expect, it } from 'vitest';

import { decidePublicRouting } from './public-routing';

describe('decidePublicRouting', () => {
  it('rewrites /@handle and /@handle/brief', () => {
    expect(decidePublicRouting('/@alexsample')).toEqual({
      action: 'rewrite',
      pathname: '/alexsample',
    });
    expect(decidePublicRouting('/@AlexSample/brief')).toEqual({
      action: 'rewrite',
      pathname: '/alexsample/brief',
    });
  });

  it('404s invalid or reserved @handles and unknown subpaths', () => {
    expect(decidePublicRouting('/@a')).toEqual({ action: 'not_found' });
    expect(decidePublicRouting('/@admin')).toEqual({ action: 'not_found' });
    expect(decidePublicRouting('/@alexsample/settings')).toEqual({ action: 'not_found' });
  });

  it('404s bare creator handles without @', () => {
    expect(decidePublicRouting('/alexsample')).toEqual({ action: 'not_found' });
    expect(decidePublicRouting('/alexsample/brief')).toEqual({ action: 'not_found' });
  });

  it('404s invent paths that are not reserved app routes', () => {
    expect(decidePublicRouting('/nonexistent')).toEqual({ action: 'not_found' });
    expect(decidePublicRouting('/nonexistent-route-zz')).toEqual({ action: 'not_found' });
  });

  it('passes through root and reserved app routes', () => {
    expect(decidePublicRouting('/')).toEqual({ action: 'next' });
    expect(decidePublicRouting('/api/health')).toEqual({ action: 'next' });
    expect(decidePublicRouting('/demo/erinvholland')).toEqual({ action: 'next' });
    expect(decidePublicRouting('/dashboard')).toEqual({ action: 'next' });
    expect(decidePublicRouting('/login')).toEqual({ action: 'next' });
  });
});
