import { describe, expect, it } from 'vitest';

import { buildDemoBannerText } from './banner';

describe('buildDemoBannerText', () => {
  it('includes creator and agency when both present', () => {
    expect(buildDemoBannerText('Erin Holland', 'Atarimae')).toBe(
      'UNOFFICIAL MOCKUP: Private preview. Not affiliated with or endorsed by Erin Holland or Atarimae.',
    );
  });

  it('omits agency clause when none', () => {
    expect(buildDemoBannerText('Jordan Demo', null)).toBe(
      'UNOFFICIAL MOCKUP: Private preview. Not affiliated with or endorsed by Jordan Demo.',
    );
  });
});
