/**
 * Client-safe magic-link send cooldown (5 minutes).
 * Persistence is localStorage keyed by normalised email — UX only;
 * the server enforces the same window via rate_limit_buckets.
 */

export const LOGIN_MAGIC_LINK_COOLDOWN_MS = 5 * 60 * 1000;

export const LOGIN_COOLDOWN_STORAGE_PREFIX = 'dd:login_cooldown:';
export const LOGIN_LAST_EMAIL_STORAGE_KEY = 'dd:login_last_email';

export function normalizeLoginEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function loginCooldownStorageKey(email: string): string {
  return `${LOGIN_COOLDOWN_STORAGE_PREFIX}${normalizeLoginEmail(email)}`;
}

/** Format remaining ms as `m:ss` (e.g. 4:32). */
export function formatLoginCountdown(remainingMs: number): string {
  const totalSec = Math.max(0, Math.ceil(remainingMs / 1000));
  const minutes = Math.floor(totalSec / 60);
  const seconds = totalSec % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

export function parseCooldownUntil(raw: string | null | undefined): number | null {
  if (raw == null || raw === '') return null;
  const until = Number(raw);
  if (!Number.isFinite(until) || until <= 0) return null;
  return until;
}

export function remainingCooldownMs(until: number, nowMs: number = Date.now()): number {
  return Math.max(0, until - nowMs);
}

function canUseStorage(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

export function readLoginCooldownUntil(email: string): number | null {
  if (!canUseStorage() || !email.trim()) return null;
  try {
    return parseCooldownUntil(window.localStorage.getItem(loginCooldownStorageKey(email)));
  } catch {
    return null;
  }
}

export function writeLoginCooldown(
  email: string,
  untilMs: number = Date.now() + LOGIN_MAGIC_LINK_COOLDOWN_MS,
): void {
  if (!canUseStorage() || !email.trim()) return;
  const normalised = normalizeLoginEmail(email);
  try {
    window.localStorage.setItem(loginCooldownStorageKey(normalised), String(untilMs));
    window.localStorage.setItem(LOGIN_LAST_EMAIL_STORAGE_KEY, normalised);
  } catch {
    // Private mode / quota — countdown still works in-memory for this session.
  }
}

export function clearLoginCooldown(email: string): void {
  if (!canUseStorage() || !email.trim()) return;
  try {
    window.localStorage.removeItem(loginCooldownStorageKey(email));
  } catch {
    // ignore
  }
}

export function readLastLoginEmail(): string | null {
  if (!canUseStorage()) return null;
  try {
    const value = window.localStorage.getItem(LOGIN_LAST_EMAIL_STORAGE_KEY);
    return value && value.trim() ? normalizeLoginEmail(value) : null;
  } catch {
    return null;
  }
}
