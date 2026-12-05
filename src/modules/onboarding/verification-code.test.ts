import { describe, expect, it } from 'vitest';

import { generateOwnershipVerificationCode } from './verification-code';

describe('generateOwnershipVerificationCode', () => {
  it('returns DD-XXXX format with unambiguous chars', () => {
    const code = generateOwnershipVerificationCode();
    expect(code).toMatch(/^DD-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{4}$/);
  });

  it('produces distinct codes across calls', () => {
    const codes = new Set(
      Array.from({ length: 20 }, () => generateOwnershipVerificationCode()),
    );
    expect(codes.size).toBeGreaterThan(1);
  });
});
