/**
 * Detect Auth.js Credentials failure URLs returned from
 * `signIn(..., { redirect: false })` when it does not throw AuthError.
 */
export function signInResultLooksLikeError(result: unknown): boolean {
  if (typeof result !== 'string' || !result) return false;
  try {
    const url = new URL(result, 'http://localhost');
    const err = url.searchParams.get('error');
    return Boolean(err && err.length > 0);
  } catch {
    return /[?&]error=/i.test(result);
  }
}
