import { describe, expect, it } from 'vitest';

import { stripEmailsAndPhones } from './strip-pii';

describe('stripEmailsAndPhones', () => {
  it('redacts emails and phones', () => {
    const out = stripEmailsAndPhones(
      'Reach sam@harbourswim.example or +61 400 123 456 about dates.',
    );
    expect(out).toContain('[redacted-email]');
    expect(out).toContain('[redacted-phone]');
    expect(out).not.toContain('sam@');
    expect(out).not.toContain('400 123');
  });

  it('leaves short numbers alone', () => {
    expect(stripEmailsAndPhones('Budget band 1500 AUD in 2026')).toContain('2026');
  });
});
