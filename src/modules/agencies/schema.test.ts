import { describe, expect, it } from 'vitest';

import {
  inviteAgencyCreatorSchema,
  inviteAgencyMemberSchema,
  patchAgencyCreatorSchema,
} from './schema';

describe('inviteAgencyMemberSchema', () => {
  it('normalises email and defaults role', () => {
    const parsed = inviteAgencyMemberSchema.parse({
      email: '  Sam@Example.COM ',
    });
    expect(parsed.email).toBe('sam@example.com');
    expect(parsed.role).toBe('member');
  });

  it('rejects invalid email', () => {
    expect(inviteAgencyMemberSchema.safeParse({ email: 'nope' }).success).toBe(
      false,
    );
  });
});

describe('inviteAgencyCreatorSchema', () => {
  it('strips @ and lowercases handle', () => {
    const parsed = inviteAgencyCreatorSchema.parse({
      handle: '@AlexSample',
    });
    expect(parsed.handle).toBe('alexsample');
    expect(parsed.approvalMode).toBe('either');
    expect(parsed.agencyCanEdit).toBe(true);
    expect(parsed.showManagedByBadge).toBe(true);
  });
});

describe('patchAgencyCreatorSchema', () => {
  it('requires at least one field', () => {
    expect(patchAgencyCreatorSchema.safeParse({}).success).toBe(false);
  });

  it('accepts approval_mode and status', () => {
    expect(
      patchAgencyCreatorSchema.parse({
        approvalMode: 'agency',
        status: 'active',
      }),
    ).toEqual({ approvalMode: 'agency', status: 'active' });
  });
});
