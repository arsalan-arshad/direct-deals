import { describe, expect, it } from 'vitest';

import {
  brandDeclinedHtml,
  brandDeclinedSubject,
  brandDeclinedText,
} from './brand-declined';

describe('E8 brand declined', () => {
  it('stays polite without scores or reasons', () => {
    const text = brandDeclinedText({
      contactName: 'Sam',
      creatorDisplayName: 'Alex Sample',
    });
    expect(text.toLowerCase()).not.toContain('score');
    expect(text.toLowerCase()).not.toContain('no-go');
    expect(text).not.toMatch(/\b\d{2,3}\b/);
    expect(brandDeclinedSubject('Alex Sample')).toContain('Update');
  });

  it('escapes HTML', () => {
    const html = brandDeclinedHtml({
      contactName: '<script>',
      creatorDisplayName: 'Alex & Co',
    });
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('Alex &amp; Co');
  });
});
