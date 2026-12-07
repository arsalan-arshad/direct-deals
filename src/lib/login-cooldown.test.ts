import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  formatLoginCountdown,
  LOGIN_COOLDOWN_STORAGE_PREFIX,
  LOGIN_LAST_EMAIL_STORAGE_KEY,
  LOGIN_MAGIC_LINK_COOLDOWN_MS,
  loginCooldownStorageKey,
  normalizeLoginEmail,
  parseCooldownUntil,
  readLastLoginEmail,
  readLoginCooldownUntil,
  remainingCooldownMs,
  writeLoginCooldown,
} from './login-cooldown';

describe('login cooldown helpers', () => {
  it('normalises email for storage keys', () => {
    expect(normalizeLoginEmail('  Alex@Example.COM ')).toBe('alex@example.com');
    expect(loginCooldownStorageKey('Alex@Example.COM')).toBe(
      `${LOGIN_COOLDOWN_STORAGE_PREFIX}alex@example.com`,
    );
  });

  it('formats countdown as m:ss', () => {
    expect(formatLoginCountdown(0)).toBe('0:00');
    expect(formatLoginCountdown(1000)).toBe('0:01');
    expect(formatLoginCountdown(4 * 60 * 1000 + 32 * 1000)).toBe('4:32');
    expect(formatLoginCountdown(LOGIN_MAGIC_LINK_COOLDOWN_MS)).toBe('5:00');
    expect(formatLoginCountdown(-50)).toBe('0:00');
  });

  it('parses cooldown until timestamps', () => {
    expect(parseCooldownUntil(null)).toBeNull();
    expect(parseCooldownUntil('')).toBeNull();
    expect(parseCooldownUntil('nope')).toBeNull();
    expect(parseCooldownUntil('1700000000000')).toBe(1700000000000);
  });

  it('computes remaining ms', () => {
    expect(remainingCooldownMs(1_000, 900)).toBe(100);
    expect(remainingCooldownMs(1_000, 1_500)).toBe(0);
  });
});

describe('login cooldown localStorage', () => {
  const store = new Map<string, string>();

  afterEach(() => {
    store.clear();
    vi.unstubAllGlobals();
  });

  it('persists cooldown until and last email', () => {
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => {
          store.set(key, value);
        },
        removeItem: (key: string) => {
          store.delete(key);
        },
      },
    });

    const until = Date.now() + 60_000;
    writeLoginCooldown('Brand@Example.com', until);

    expect(store.get(LOGIN_LAST_EMAIL_STORAGE_KEY)).toBe('brand@example.com');
    expect(readLastLoginEmail()).toBe('brand@example.com');
    expect(readLoginCooldownUntil('brand@example.com')).toBe(until);
    expect(readLoginCooldownUntil('other@example.com')).toBeNull();
  });
});
