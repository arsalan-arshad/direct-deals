import { describe, expect, it } from 'vitest';

import { signInResultLooksLikeError } from './admin-sign-in-result';

describe('signInResultLooksLikeError', () => {
  it('returns false for success callback URLs', () => {
    expect(signInResultLooksLikeError('http://localhost:3000/admin')).toBe(false);
    expect(signInResultLooksLikeError('/admin')).toBe(false);
    expect(signInResultLooksLikeError(undefined)).toBe(false);
    expect(signInResultLooksLikeError(null)).toBe(false);
  });

  it('returns true when error query is present', () => {
    expect(
      signInResultLooksLikeError(
        'http://localhost:3000/login?error=CredentialsSignin',
      ),
    ).toBe(true);
    expect(signInResultLooksLikeError('/login?error=AccessDenied')).toBe(true);
    expect(signInResultLooksLikeError('/api/auth/error?error=Configuration')).toBe(
      true,
    );
  });
});
