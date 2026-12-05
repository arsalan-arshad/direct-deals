import { describe, expect, it } from 'vitest';

import { welcomeHtml, welcomeSubject, welcomeText } from './welcome';

describe('welcome email', () => {
  it('points to onboarding', () => {
    expect(welcomeSubject()).toContain('Welcome');
    expect(welcomeText({ appOrigin: 'https://deals.arsalandev.studio' })).toContain(
      '/onboarding',
    );
    expect(welcomeHtml({ appOrigin: 'https://deals.arsalandev.studio' })).toContain(
      '/onboarding',
    );
  });
});
