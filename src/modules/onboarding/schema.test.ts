import { describe, expect, it } from 'vitest';

import {
  createAgencyOnboardingSchema,
  createCreatorOnboardingSchema,
} from './schema';

describe('createCreatorOnboardingSchema', () => {
  it('accepts a minimal valid creator payload', () => {
    const parsed = createCreatorOnboardingSchema.safeParse({
      handle: 'Alex.Creator',
      displayName: 'Alex Creator',
      bio: 'Travel and lifestyle.',
      niche: 'Travel',
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.handle).toBe('alex.creator');
      expect(parsed.data.ownershipVerificationMethod).toBe('bio_code');
    }
  });

  it('rejects reserved handles', () => {
    const parsed = createCreatorOnboardingSchema.safeParse({
      handle: 'admin',
      displayName: 'Admin',
    });
    expect(parsed.success).toBe(false);
  });

  it('requires proof URL when method is profile_link', () => {
    const parsed = createCreatorOnboardingSchema.safeParse({
      handle: 'alex',
      displayName: 'Alex',
      ownershipVerificationMethod: 'profile_link',
    });
    expect(parsed.success).toBe(false);
  });
});

describe('createAgencyOnboardingSchema', () => {
  it('accepts agency name and optional website', () => {
    const parsed = createAgencyOnboardingSchema.safeParse({
      name: 'Sample Talent',
      websiteUrl: 'https://sample-talent.example',
      inviteCreatorHandles: ['@alex'],
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.inviteCreatorHandles).toEqual(['alex']);
    }
  });
});
