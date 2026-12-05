import { describe, expect, it } from 'vitest';

import { briefSubmitSchema } from './schema';

const validBase = {
  creatorHandle: 'alexsample',
  brandName: 'Harbour Swim Co',
  brandWebsiteUrl: 'https://harbourswim.example',
  contactName: 'Sam',
  contactEmail: 'Sam@HarbourSwim.example',
  packageId: null,
  campaignStart: null,
  campaignEnd: null,
  campaignFlexible: false,
  budgetRange: '1000-2500',
  productUrl: null,
  message: 'We are launching a summer line.',
  consentShareContact: true as const,
  company: '',
};

describe('briefSubmitSchema', () => {
  it('accepts a valid payload and lowercases email', () => {
    const parsed = briefSubmitSchema.safeParse(validBase);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.contactEmail).toBe('sam@harbourswim.example');
      expect(parsed.data.company).toBe('');
    }
  });

  it('rejects missing consent', () => {
    const parsed = briefSubmitSchema.safeParse({
      ...validBase,
      consentShareContact: false,
    });
    expect(parsed.success).toBe(false);
  });

  it('rejects unknown budget range', () => {
    const parsed = briefSubmitSchema.safeParse({
      ...validBase,
      budgetRange: 'infinite-money',
    });
    expect(parsed.success).toBe(false);
  });

  it('rejects inverted campaign dates', () => {
    const parsed = briefSubmitSchema.safeParse({
      ...validBase,
      campaignStart: '2027-02-01',
      campaignEnd: '2027-01-01',
    });
    expect(parsed.success).toBe(false);
  });

  it('treats empty packageId as null', () => {
    const parsed = briefSubmitSchema.safeParse({
      ...validBase,
      packageId: '',
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.packageId).toBeNull();
  });
});
