/**
 * Auth is usable only when AUTH_SECRET and DATABASE_URL are set.
 * CI / local without secrets must still build; runtime sign-in fails closed.
 */
export function isAuthConfigured(): boolean {
  const secret = process.env.AUTH_SECRET?.trim() ?? '';
  const databaseUrl = process.env.DATABASE_URL?.trim() ?? '';
  return secret.length > 0 && databaseUrl.length > 0;
}

/**
 * Secret for NextAuth module init. Never invent production values.
 * Placeholder exists only so `next build` / CI can import the module when AUTH_SECRET is empty.
 * Runtime paths gate on isAuthConfigured().
 */
export function authSecretForInit(): string {
  const secret = process.env.AUTH_SECRET?.trim();
  if (secret) return secret;
  return 'build-time-unconfigured-auth-secret';
}
